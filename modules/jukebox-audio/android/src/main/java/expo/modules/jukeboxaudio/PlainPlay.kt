package expo.modules.jukeboxaudio

import java.util.concurrent.CopyOnWriteArrayList

/**
 * The record played as it is, for as long as the game is played against it:
 * no crossfade or fade of any kind, none of the effects, no equaliser and no
 * levelling, and the song stopping at its end rather than running into the
 * next (30 Nov, Kayra). Whatever the listener chose is left as chosen and
 * comes back the moment the run is over: nothing is written, the places that
 * hear the music only ask here as they go (`Effects.settings`,
 * `Parametric.curve`, `Loudness.level`, `Crossfader.settings`,
 * `AudioEffects.apply`), and the service is told to look again
 * ([listen]).
 */
object PlainPlay {
  @Volatile
  var on = false
    private set

  private val listeners = CopyOnWriteArrayList<(Boolean) -> Unit>()

  fun set(value: Boolean) {
    if (value == on) return
    on = value
    for (listener in listeners) listener(value)
  }

  /** Told of every change, on the thread that made it; the returned function stops it. */
  fun listen(listener: (Boolean) -> Unit): () -> Unit {
    listeners.add(listener)
    return { listeners.remove(listener) }
  }
}
