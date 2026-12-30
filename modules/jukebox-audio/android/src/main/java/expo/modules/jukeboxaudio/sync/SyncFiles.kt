package expo.modules.jukeboxaudio.sync

import android.content.Context
import android.net.Uri
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.RandomAccessFile
import java.security.MessageDigest
import java.util.Base64

/** The most one `chunk` frame carries (docs/sync-protocol.md §8.2). */
private const val CHUNK = 512 * 1024

/**
 * Files between this phone and a computer over the open link (docs/sync-protocol.md
 * §8.2), a song by its sid or a picture by its hash: what arrives written to
 * a `.part` file as it comes, checked whole against the sender's size and
 * hash, and kept as `.done` until it is placed; what is asked for read and
 * sent in chunks. Here and not in JavaScript, so that half a mebibyte of
 * base64 a frame never crosses to the screen's thread; only how far a file
 * has come does.
 */
internal class SyncFiles(context: Context) {
  private val dir = File(context.cacheDir, "sync-in").apply { mkdirs() }

  /** The local name of a file being received: a sid or a hash, kept to what a file name may hold. */
  private fun nameOf(key: String) = key.filter { it.isLetterOrDigit() || it == '-' }.take(80)

  fun part(key: String) = File(dir, nameOf(key) + ".part")
  fun done(key: String) = File(dir, nameOf(key) + ".done")

  /** How much of [key] is held already, to ask from there after a break. */
  fun held(key: String): Long = part(key).takeIf { it.exists() }?.length() ?: 0L

  /** What one of `chunk`, `got` or `no` for a file says: whether it was one, and what to tell. */
  fun take(frame: JSONObject): Map<String, Any?>? {
    val key = frame.optString("sid").ifEmpty { frame.optString("hash") }.ifEmpty { return null }
    return when (frame.optString("t")) {
      "chunk" -> {
        val data = decode(frame.getString("data"))
        val at = frame.getLong("at")
        RandomAccessFile(part(key), "rw").use { file ->
          file.seek(at)
          file.write(data)
        }
        mapOf("key" to key, "state" to "coming", "bytes" to (at + data.size).toDouble())
      }
      "got" -> {
        val file = part(key)
        val whole = file.exists() && file.length() == frame.optLong("size", -1) && sha256(file) == frame.optString("sha256")
        if (whole) {
          done(key).delete()
          file.renameTo(done(key))
        } else file.delete()
        mapOf("key" to key, "state" to if (whole) "got" else "bad", "bytes" to frame.optLong("size").toDouble())
      }
      "no" -> mapOf("key" to key, "state" to "no", "why" to frame.optString("why"))
      else -> null
    }
  }

  /** The file a received [key] is, checked whole, or null where none is. */
  fun received(key: String): File? = done(key).takeIf { it.exists() }

  fun forget(key: String) {
    part(key).delete()
    done(key).delete()
  }

  companion object {
    /**
     * A chunk's bytes, from base64 of either alphabet, padded or not: the
     * computer writes the URL alphabet without padding, as it writes the
     * greeting's nonces (11 Dec: its first cover failed here on `_`).
     */
    fun decode(text: String): ByteArray {
      val plain = text.trim().replace('-', '+').replace('_', '/')
      return Base64.getDecoder().decode(plain + "=".repeat((4 - plain.length % 4) % 4))
    }

    fun sha256(file: File): String = FileInputStream(file).use { sha256Of(it) }

    fun sha256Of(input: java.io.InputStream): String {
      val digest = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(64 * 1024)
      while (true) {
        val read = input.read(buffer)
        if (read < 0) break
        digest.update(buffer, 0, read)
      }
      return SyncCrypto.hex(digest.digest())
    }

    /**
     * [uri] sent to the computer from [from] in chunks over [link], under
     * [field] ("sid" or "hash") [key], then `got` with the whole file's size
     * and hash; `no` where it cannot be read.
     */
    fun serve(context: Context, link: SyncLink, field: String, key: String, uri: String, from: Long) {
      val resolver = context.contentResolver
      try {
        val size = resolver.openFileDescriptor(Uri.parse(uri), "r")!!.use { it.statSize }
        val digest = MessageDigest.getInstance("SHA-256")
        resolver.openInputStream(Uri.parse(uri))!!.use { input ->
          val buffer = ByteArray(CHUNK)
          var at = 0L
          while (true) {
            var filled = 0
            while (filled < CHUNK) {
              val read = input.read(buffer, filled, CHUNK - filled)
              if (read < 0) break
              filled += read
            }
            if (filled == 0) break
            digest.update(buffer, 0, filled)
            // What the computer holds already is hashed and not sent.
            val skip = (from - at).coerceIn(0L, filled.toLong()).toInt()
            if (skip < filled) {
              val data = Base64.getEncoder().encodeToString(buffer.copyOfRange(skip, filled))
              link.send(JSONObject().put("t", "chunk").put(field, key).put("at", at + skip).put("data", data))
            }
            at += filled
            if (filled < CHUNK) break
          }
          link.send(JSONObject().put("t", "got").put(field, key).put("size", size).put("sha256", SyncCrypto.hex(digest.digest())))
        }
      } catch (error: Exception) {
        if (link.closed) return
        runCatching { link.send(JSONObject().put("t", "no").put(field, key).put("why", "unreadable")) }
      }
    }
  }
}
