package expo.modules.jukeboxaudio.transitions

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * The shape of every fade the player makes: a crossfade's two sides, and a
 * pause, a seek or a skip fading in or out.
 *
 * An S, slow at both ends and quick in the middle (4 Dec, Kayra: the fades
 * came in and went out too hard). The quarter circle that was used before
 * leaves its slope at the ends -- the song going out stayed loud nearly to
 * the end and then dropped, and the one coming in jumped up from nothing --
 * so the time along the fade is first eased (smoothstep), and the circle
 * walked along that. Equal power still, where it is chosen: the two sides of
 * a crossfade always add up to the same loudness, now with no edge at either
 * end. Linear, where that is chosen, is the same S in amplitude.
 */
internal object FadeCurve {
  /** The gain at [index] of [length] frames into a fade, rising from silence or falling to it. */
  fun gain(rising: Boolean, equalPower: Boolean, index: Long, length: Long): Float {
    if (length <= 0) return if (rising) 1f else 0f
    val t = (index.toDouble() / length).coerceIn(0.0, 1.0)
    val eased = t * t * (3 - 2 * t)
    val along = if (rising) eased else 1 - eased
    return if (equalPower) sin(along * PI / 2).toFloat() else along.toFloat()
  }
}
