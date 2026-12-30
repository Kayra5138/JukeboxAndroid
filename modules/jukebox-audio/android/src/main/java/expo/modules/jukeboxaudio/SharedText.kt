package expo.modules.jukeboxaudio

import android.content.Intent

/**
 * Words shared to the app from another, as YouTube Music and Spotify share
 * a song: a line of text with a link in it, which the app reads for the
 * song it is to (`src/lib/share/foreign.ts`, 4 Dec, Kayra). Handed over once,
 * as [OpenedAudio] hands over a file, so that turning the phone or coming
 * back to the app does not open the song again.
 */
internal object SharedText {
  private const val HANDLED = "expo.modules.jukeboxaudio.SHARED_TEXT_HANDLED"

  /** A share's words, or null for any other intent and for one already taken. */
  fun take(intent: Intent?): String? {
    if (intent == null || intent.action != Intent.ACTION_SEND || intent.getBooleanExtra(HANDLED, false)) return null
    if (intent.type?.startsWith("text/") != true) return null
    val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.takeIf { it.isNotBlank() } ?: return null
    intent.putExtra(HANDLED, true)
    return text
  }
}
