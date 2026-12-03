package expo.modules.jukeboxaudio

import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider

/**
 * Hands out the copies a song sent as a document is made from
 * (`TrackShare`), and says of each that it is a file of no particular kind.
 * That is the whole of why it is ours and not the library's own: a chat asks
 * the provider what a file is, and goes by the answer, a sound being sent as
 * one to be played where it is and anything else as a document.
 *
 * Not exported: only the app chosen in the share sheet can read a copy, by
 * the leave the share passes on to it.
 */
class SharedFileProvider : FileProvider() {
  override fun getType(uri: Uri): String = TYPE

  companion object {
    const val TYPE = "application/octet-stream"

    /** Under the app's cache: see `res/xml/jukebox_shared_paths.xml`. */
    const val FOLDER = "shared"

    fun authority(context: Context): String = "${context.packageName}.shared"
  }
}
