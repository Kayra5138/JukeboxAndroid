package expo.modules.jukeboxaudio

import android.content.Context
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer

/**
 * The music's speed and pitch, kept on the phone and put back on the player
 * when the service is started again.
 *
 * The player held them only for as long as it was running: the app closed
 * or brought up to date, the service was made afresh at as recorded, and a
 * song left slowed and reverbed came back reverbed only -- the reverb is the
 * effects', which are kept (`EffectsStore`), and the speed and the pitch were
 * nobody's -- with nothing shown chosen, since what is chosen is read off the
 * speed and the pitch (26 Nov, Kayra). A tape's own speed is the tapes' to
 * keep (`Tapes.applySpeed`), so only what the music plays at is kept here.
 */
internal class MusicSpeed(private val context: Context, private val player: ExoPlayer) : Player.Listener {
  /** Puts what was kept on the player: before anything is put back in it, so that the first note is at it. */
  fun restore() {
    val prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
    if (!prefs.contains(SPEED)) return
    val speed = prefs.getFloat(SPEED, 1f).takeIf { it > 0f } ?: 1f
    val pitch = prefs.getFloat(PITCH, 1f).takeIf { it > 0f } ?: 1f
    if (speed == 1f && pitch == 1f) return
    player.playbackParameters = PlaybackParameters(speed, pitch)
  }

  override fun onPlaybackParametersChanged(playbackParameters: PlaybackParameters) {
    // A tape's speed is not the music's: kept apart by the tapes, and not to be found on the music after it.
    if (Tapes.isTape(context, player.currentMediaItem)) return
    context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
      .edit()
      .putFloat(SPEED, playbackParameters.speed)
      .putFloat(PITCH, playbackParameters.pitch)
      .apply()
  }

  private companion object {
    const val FILE = "jukebox.music"
    const val SPEED = "speed"
    const val PITCH = "pitch"
  }
}
