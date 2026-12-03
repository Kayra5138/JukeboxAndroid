package expo.modules.jukeboxaudio

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

/**
 * Handing songs to another app: a chat, a mail, a file manager, a phone
 * nearby.
 *
 * The files go as the media store's own addresses, with leave to read them
 * passed on to whatever app is chosen and to nothing else. Nothing is copied
 * and no provider of the app's own is needed: the media store already serves
 * these files to anybody this app vouches for. An address of any other kind
 * -- a file of the app's own, a sound file another app lent it once -- is not
 * this app's to lend, and is left out.
 */
internal object TrackShare {
  /**
   * Offers [addresses] to the app the user picks, under the system's chooser
   * headed [title]. False when none of them could be offered.
   *
   * [asFile] sends them as documents, the files themselves kept as they
   * came, rather than as sounds a chat plays where they are. Saying so on
   * the intent was not enough (2 Dec, Kayra, WhatsApp): a chat asks the
   * media store what a file is, and it says a sound. So a document goes as a
   * copy of the app's own, handed out by a provider that calls every file
   * one of no particular kind (`SharedFileProvider`).
   */
  fun share(context: Context, addresses: List<String>, title: String, asFile: Boolean = false): Boolean {
    val songs = addresses.map(Uri::parse).filter { it.scheme == "content" }.distinct()
    val uris = if (asFile) asDocuments(context, songs) else songs
    if (uris.isEmpty()) return false

    val send = if (uris.size == 1) {
      Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris[0])
    } else {
      Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris))
    }
    send.type = if (asFile) SharedFileProvider.TYPE else typeOf(context, uris)
    // The grant travels with the clip, which is what the chooser passes on
    // to the app chosen; the extra alone is not read for it everywhere.
    val clip = ClipData.newRawUri(null, uris[0])
    for (uri in uris.drop(1)) clip.addItem(ClipData.Item(uri))
    send.clipData = clip
    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)

    val chooser = Intent.createChooser(send, title).apply {
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      // Started from outside an activity, so it needs its own task.
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(chooser)
    return true
  }

  /** How long a copy made for a document is kept: as long as a chat may take to read it, sent or not. */
  private const val KEPT_MS = 24 * 60 * 60 * 1000L

  /**
   * Copies of [songs] under the app's cache, each in a folder of its own so
   * that two of one name keep it, at the provider's addresses. Copies of an
   * earlier share go once they are a day old; the cache is the system's to
   * empty besides.
   */
  private fun asDocuments(context: Context, songs: List<Uri>): List<Uri> {
    val folder = File(context.cacheDir, SharedFileProvider.FOLDER).apply { mkdirs() }
    val now = System.currentTimeMillis()
    folder.listFiles()?.forEach { if (now - it.lastModified() > KEPT_MS) it.deleteRecursively() }
    return songs.mapNotNull { song ->
      runCatching {
        val name = nameOf(context, song)
        val copy = File(File(folder, UUID.randomUUID().toString()).apply { mkdirs() }, name)
        context.contentResolver.openInputStream(song)!!.use { input -> copy.outputStream().use { input.copyTo(it) } }
        FileProvider.getUriForFile(context, SharedFileProvider.authority(context), copy)
      }.getOrNull()
    }
  }

  /** The file's own name, as a document is shown by, with nothing in it that would lead out of its folder. */
  private fun nameOf(context: Context, uri: Uri): String {
    val named = runCatching {
      context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { row ->
        if (row.moveToFirst()) row.getString(0) else null
      }
    }.getOrNull()
    return named?.replace(Regex("[/\\\\]"), "_")?.trim()?.takeIf { it.isNotEmpty() && it != "." && it != ".." } ?: "song"
  }

  /**
   * The one type all the files are, where they agree; any sound at all
   * where they are sounds of different kinds, which is what an app that
   * takes sound files says it takes; and anything whatever where even that
   * is not so.
   */
  private fun typeOf(context: Context, uris: List<Uri>): String {
    val types = uris.map { runCatching { context.contentResolver.getType(it) }.getOrNull() ?: "audio/*" }.distinct()
    types.singleOrNull()?.let { return it }
    return if (types.all { it.startsWith("audio/") }) "audio/*" else "*/*"
  }
}
