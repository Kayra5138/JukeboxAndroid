package expo.modules.jukeboxaudio

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.InputStreamReader
import java.io.Reader
import java.io.Serializable
import java.util.zip.ZipInputStream

/**
 * Choosing the files another app exported a listening history in, one or
 * several at once: Spotify's history comes as a file a year, ListenBrainz's
 * as a file a month.
 *
 * Every kind of file is offered, for the reason a backup is (see
 * [BackupOpen]): what a file is called by the time it reaches a phone says
 * little about what is in it, and whether it is a history is decided by
 * reading it.
 */
class HistoryFilesOpen : AppContextActivityResultContract<HistoryFilesOpen.Input, List<String>> {
  class Input : Serializable

  override fun createIntent(context: Context, input: Input): Intent =
    Intent(Intent.ACTION_OPEN_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType("*/*")
      .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)

  override fun parseResult(input: Input, resultCode: Int, intent: Intent?): List<String> {
    if (resultCode != Activity.RESULT_OK || intent == null) return emptyList()
    val clips = intent.clipData
    if (clips != null && clips.itemCount > 0) return (0 until clips.itemCount).mapNotNull { clips.getItemAt(it).uri?.toString() }
    return listOfNotNull(intent.data?.toString())
  }
}

/**
 * Reading those files, a part at a time.
 *
 * A part is the file itself, or, for a zip as the services hand them out,
 * one file inside it that looks like a history. Only those are ever read out
 * of a zip. Spotify's holds the account's payments, searches and addresses
 * besides what was played, and none of that is any business of this app's,
 * so it is passed over unread.
 *
 * A part at a time, so that what crosses to JavaScript at once is one year
 * of somebody's listening and not ten: each part is read, made sense of
 * there, and let go before the next is asked for. What any of it says is
 * decided there (`src/lib/history/import.ts`), where it is tested.
 *
 * Google's record of what was watched on YouTube is the one part read here
 * as well as passed over: only its songs heard on YouTube Music are handed
 * on, each entry as it was written ([watchedMusic]). The rest of it, every
 * video and search of the account's, is none of this app's business, and
 * years of it are several times what may be read at once (2 Dec: 130 MB
 * for 15 MB of songs).
 */
internal object HistoryFiles {
  /**
   * The most one part may be. A year of Spotify's fullest history is around
   * a dozen megabytes, and a Last.fm export of a quarter of a million
   * scrobbles about as much; this is several times either, and little enough
   * that a film picked by mistake is turned away rather than read whole.
   */
  private const val LIMIT = 48 * 1024 * 1024

  /** The name a part of a plain file goes by: there is only the one. */
  private const val WHOLE = ""

  /** Each picked file's address and name. */
  fun describe(context: Context, addresses: List<String>): List<Map<String, Any?>> =
    addresses.map { address -> mapOf("uri" to address, "name" to (name(context, Uri.parse(address)) ?: Uri.parse(address).lastPathSegment ?: "")) }

  /**
   * The parts of the file at [address] worth reading, by name: [WHOLE] for a
   * file that is not a zip. Throws when it cannot be opened.
   */
  fun parts(context: Context, address: String): List<String> = open(context, address).use { stream ->
    if (!isZip(stream)) return listOf(WHOLE)
    val zip = ZipInputStream(stream)
    val found = mutableListOf<String>()
    while (true) {
      val entry = zip.nextEntry ?: break
      if (entry.isDirectory) continue
      if (nested(entry.name)) {
        // Read where it lies, without being unpacked anywhere; and not closed, which would close the zip around it.
        val inner = ZipInputStream(zip)
        while (true) {
          val part = inner.nextEntry ?: break
          if (!part.isDirectory && worthReading(part.name)) found += "${entry.name}$INSIDE${part.name}"
        }
      } else if (worthReading(entry.name)) found += entry.name
    }
    found
  }

  /**
   * The text of one part, or null when it is larger than [LIMIT]. Throws when
   * the file cannot be opened or the part is not in it.
   */
  fun read(context: Context, address: String, part: String): String? = open(context, address).use { stream ->
    if (part == WHOLE) return readable(stream)
    val outer = part.substringBefore(INSIDE)
    val within = part.substringAfter(INSIDE, "")
    val zip = ZipInputStream(stream)
    while (true) {
      val entry = zip.nextEntry ?: break
      if (entry.name != outer) continue
      if (within.isEmpty()) return readable(zip)
      val inner = ZipInputStream(zip)
      while (true) {
        val each = inner.nextEntry ?: break
        if (each.name == within) return readable(inner)
      }
    }
    throw Told(R.string.jukebox_file_not_opened)
  }

  /** Between a zip inside the zip and a file inside that, in the name of a part. */
  private const val INSIDE = "!/"

  /**
   * Whether a zip inside the zip is looked into: Apple's copy of an account's
   * data, which may come as a zip of zips. No other.
   */
  private fun nested(path: String): Boolean =
    path.endsWith(".zip", ignoreCase = true) && Regex("(?i)apple").containsMatchIn(path)

  /**
   * Whether a file in a zip is one of the histories: Spotify's of music, in
   * either of the forms it gives; Apple Music's of each day; ListenBrainz's,
   * one file a month in a folder of listens; or a table of scrobbles, which
   * is what a Last.fm export is.
   */
  private fun worthReading(path: String): Boolean {
    val name = path.substringAfterLast('/')
    if (name.startsWith(".")) return false
    // Apple's copy of an account's data: the one table of what was played each day, and nothing else of it,
    // not the purchases, the devices or the table of every play with where the phone was.
    if (Regex("(?i)apple").containsMatchIn(path)) return Regex("(?i)Play History Daily Tracks.*\\.csv$").containsMatchIn(name)
    // Google's copy of an account's data, of YouTube: its history of what was watched, a page or JSON in a folder named
    // in the account's language, and the table of the songs of the YouTube Music library; none of the rest of it,
    // the playlists, the subscriptions, the comments, the videos uploaded.
    if (Regex("(?i)(^|/)YouTube").containsMatchIn(path)) {
      if (Regex("(?i)^music library songs.*\\.csv$").containsMatchIn(name)) return true
      return Regex("(?i)\\.(json|html)$").containsMatchIn(name)
    }
    // Spotify's history of podcasts and videos, which are not songs: a newer export names them as it names music.
    if (Regex("(?i)^StreamingHistory_(podcast|video)").containsMatchIn(name)) return false
    if (Regex("(?i)^StreamingHistory.*\\.json$").matches(name)) return true
    if (Regex("(?i)^Streaming_History_Audio.*\\.json$").matches(name)) return true
    if (Regex("(?i)(^|/)listens/").containsMatchIn(path) && Regex("(?i)\\.jsonl?$").containsMatchIn(name)) return true
    return Regex("(?i)\\.csv$").containsMatchIn(name)
  }

  private fun open(context: Context, address: String): InputStream =
    context.contentResolver.openInputStream(Uri.parse(address))?.buffered()
      ?: throw Told(R.string.jukebox_file_not_opened)

  /** A zip begins `PK` and two bytes that say what follows; looked at without being taken off the stream. */
  private fun isZip(stream: InputStream): Boolean {
    stream.mark(4)
    val head = ByteArray(4)
    var filled = 0
    while (filled < head.size) {
      val read = stream.read(head, filled, head.size - filled)
      if (read < 0) break
      filled += read
    }
    stream.reset()
    return filled == 4 && head[0] == 'P'.code.toByte() && head[1] == 'K'.code.toByte() && head[2] == 3.toByte() && head[3] == 4.toByte()
  }

  /** How much of a part is looked at to know what it is: the record of what was watched has its first entry within this. */
  private const val PEEK = 512 * 1024

  /**
   * The text of a part as JavaScript is to have it: of the record of what
   * was watched on YouTube, its songs alone ([watchedMusic]); of anything
   * else, the whole, up to [LIMIT].
   */
  private fun readable(stream: InputStream): String? {
    val buffered = BufferedInputStream(stream, PEEK)
    buffered.mark(PEEK)
    val head = ByteArray(PEEK)
    var filled = 0
    while (filled < PEEK) {
      val read = buffered.read(head, filled, PEEK - filled)
      if (read < 0) break
      filled += read
    }
    buffered.reset()
    val start = String(head, 0, filled, Charsets.UTF_8)
    val kind = watchedKind(start) ?: return bounded(buffered)
    return watchedMusic(InputStreamReader(buffered, Charsets.UTF_8), kind)
  }

  private fun bounded(stream: InputStream): String? {
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(64 * 1024)
    while (true) {
      val read = stream.read(buffer)
      if (read < 0) break
      out.write(buffer, 0, read)
      if (out.size() > LIMIT) return null
    }
    return out.toString(Charsets.UTF_8.name())
  }

  /** What the file is called, where whoever is serving it will say. */
  private fun name(context: Context, uri: Uri): String? = runCatching {
    context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) cursor.getString(0) else null
    }
  }.getOrNull()
}

/** How Google wrote what was watched on YouTube: as a page, or as JSON. */
internal enum class Watched { PAGE, JSON }

/** Which way [head], the start of a file, is the record of what was watched on YouTube; null where it is not that. */
internal fun watchedKind(head: String): Watched? = when {
  head.contains("class=\"outer-cell") && head.contains("youtube.com/watch") -> Watched.PAGE
  head.contains("\"titleUrl\"") && head.contains("youtube.com/watch") -> Watched.JSON
  else -> null
}

/** Whether an entry of the record is a song heard on YouTube Music. */
private fun isMusic(entry: CharSequence): Boolean = entry.contains("music.youtube.com/watch")

/** The most of the songs handed on: as much as any part may be. */
internal const val WATCHED_LIMIT = 48 * 1024 * 1024

/**
 * The songs heard on YouTube Music in the record of what was watched, read
 * from [reader] an entry at a time and each kept as it was written, the
 * rest let go as it is passed: as a page of those entries, or a list of
 * them. Null where the songs alone are more than [WATCHED_LIMIT].
 *
 * The page is a box an entry, each beginning `<div class="outer-cell`; the
 * JSON a list of objects, found by their braces outside of strings. Neither
 * is otherwise made sense of here: that is `src/lib/history/youtube.ts`.
 */
internal fun watchedMusic(reader: Reader, kind: Watched): String? =
  if (kind == Watched.PAGE) watchedPage(reader) else watchedJson(reader)

private const val CELL = "<div class=\"outer-cell"

private fun watchedPage(reader: Reader): String? {
  val out = StringBuilder("<html><body>")
  val pending = StringBuilder()
  val chunk = CharArray(64 * 1024)
  // Each whole entry in [pending], from one beginning to the next; what is before the first is let go.
  fun keepWhole() {
    var start = pending.indexOf(CELL)
    if (start < 0) {
      // Nothing begun yet: only as much kept as could be the start of a beginning.
      if (pending.length > CELL.length) pending.delete(0, pending.length - CELL.length)
      return
    }
    while (true) {
      val next = pending.indexOf(CELL, start + CELL.length)
      if (next < 0) break
      if (isMusic(pending.subSequence(start, next))) out.append(pending, start, next)
      start = next
    }
    pending.delete(0, start)
  }
  while (true) {
    val read = reader.read(chunk)
    if (read < 0) break
    pending.append(chunk, 0, read)
    keepWhole()
    if (out.length > WATCHED_LIMIT) return null
  }
  // The last entry, which runs to the end of the page.
  val last = pending.indexOf(CELL)
  if (last >= 0 && isMusic(pending.subSequence(last, pending.length))) out.append(pending, last, pending.length)
  if (out.length > WATCHED_LIMIT) return null
  return out.append("</body></html>").toString()
}

private fun watchedJson(reader: Reader): String? {
  val out = StringBuilder("[")
  val entry = StringBuilder()
  var depth = 0
  var quoted = false
  var escaped = false
  var first = true
  val chunk = CharArray(64 * 1024)
  while (true) {
    val read = reader.read(chunk)
    if (read < 0) break
    for (index in 0 until read) {
      val char = chunk[index]
      if (depth > 0) entry.append(char)
      if (quoted) {
        if (escaped) escaped = false
        else if (char == '\\') escaped = true
        else if (char == '"') quoted = false
        continue
      }
      when (char) {
        '"' -> if (depth > 0) quoted = true
        '{' -> {
          if (depth == 0) {
            entry.setLength(0)
            entry.append(char)
          }
          depth++
        }
        '}' -> if (depth > 0) {
          depth--
          if (depth == 0) {
            if (isMusic(entry)) {
              if (!first) out.append(',')
              out.append(entry)
              first = false
            }
            entry.setLength(0)
            if (out.length > WATCHED_LIMIT) return null
          }
        }
      }
    }
  }
  return out.append(']').toString()
}
