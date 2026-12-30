package expo.modules.jukeboxaudio.transitions

/** Which end of a song's trim. */
internal enum class TrimEnd { START, FINISH }

/** A song's sound at a place in it. */
internal interface TrimSound {
  /** [channel] of the song at [ms] milliseconds of its file; nothing past either end of it. */
  fun at(ms: Double, channel: Int): Float
}

/**
 * What is heard while a song's ends are chosen (29 Dec, Kayra: choosing by
 * ear, live), a frame at a time.
 *
 * An end under a finger is heard where it is. The start is heard from there
 * on, as the song would begin, and begun again as the finger moves; the
 * finish is heard up to there and stops, as the song would end, over and over
 * for as long as it is held. While the finger is moving, what is heard is a
 * short piece at each place it comes to, as editors scrub: shorter than
 * [PIECE_MS] and it is a buzz and no longer the song.
 *
 * The sound at the finish is what comes before it, never after: what comes
 * after is what is being taken off.
 */
internal class TrimReader(outRate: Int, private val lengthMs: Double) {
  companion object {
    const val PIECE_MS = 100.0
    /** How much of the song leads up to its finish each time it is heard. */
    const val LEAD_MS = 1_500.0
    /** The quiet after the finish before it is heard again: enough that it is heard as an ending. */
    const val GAP_MS = 400.0
    /** One place faded into another: enough not to click. */
    const val FADE_MS = 8.0
    private const val NOWHERE = -1.0
  }

  private enum class Doing { NOTHING, PLAYING, HOLDING }

  private val step = 1000.0 / outRate
  private val fadeStep = (step / FADE_MS).toFloat()

  private var from = 0.0
  private var to = lengthMs
  private var doing = Doing.NOTHING
  private var held = TrimEnd.START
  /** The finger has moved since what is heard was begun. */
  private var moved = false
  /** What is heard is a piece from under a moving finger, and not a whole lead up to the finish. */
  private var piece = false
  /** Playing stops at the finish: not where it was begun past it, to hear what lies there. */
  private var stops = true
  private var since = PIECE_MS
  private var quiet = 0.0

  private var place = NOWHERE
  private var fade = 0f
  private var last = NOWHERE
  private var lastFade = 0f

  /** Where in the song it is, in milliseconds, or less than nought where nothing is heard. */
  @get:Synchronized val at: Double get() = place

  /** Whether anything is being listened to, the quiet between one ending and the next included. */
  @get:Synchronized val busy: Boolean get() = doing != Doing.NOTHING

  /** Whether the last of what was heard has faded. */
  @get:Synchronized val still: Boolean get() = doing == Doing.NOTHING && lastFade <= 0f

  /** The two ends, moved without a finger on them: what is playing plays on. */
  @Synchronized
  fun ends(from: Double, to: Double) {
    this.from = from
    this.to = to
  }

  /** A finger on [end], and each place it moves it to. */
  @Synchronized
  fun hold(end: TrimEnd, from: Double, to: Double) {
    val same = doing == Doing.HOLDING && held == end
    if (!same || from != this.from || to != this.to) moved = true
    if (!same) since = PIECE_MS
    ends(from, to)
    held = end
    doing = Doing.HOLDING
  }

  /** The finger lifted: the start plays on, and the finish is heard once more, whole. */
  @Synchronized
  fun letGo() {
    if (doing != Doing.HOLDING) return
    if (held == TrimEnd.START) {
      if (moved || place < 0) jump(from)
    } else if (moved || piece || place < 0) {
      jump(maxOf(0.0, to - LEAD_MS))
    }
    moved = false
    stops = true
    doing = Doing.PLAYING
  }

  /** [end] heard once where it is: moved by a button. */
  @Synchronized
  fun hear(end: TrimEnd, from: Double, to: Double) {
    ends(from, to)
    jump(if (end == TrimEnd.START) from else maxOf(0.0, to - LEAD_MS))
    stops = true
    doing = Doing.PLAYING
  }

  /** The song from [ms]: to its finish, or past it where that is where it was begun. */
  @Synchronized
  fun play(ms: Double) {
    jump(ms.coerceIn(0.0, lengthMs))
    stops = ms < to
    doing = Doing.PLAYING
  }

  @Synchronized
  fun stop() {
    jump(NOWHERE)
    doing = Doing.NOTHING
  }

  /** The next [frames], stereo, into [out]. */
  @Synchronized
  fun render(sound: TrimSound, out: FloatArray, frames: Int) {
    for (frame in 0 until frames) {
      decide()
      var left = 0f
      var right = 0f
      if (place >= 0) {
        fade = minOf(1f, fade + fadeStep)
        left = sound.at(place, 0) * fade
        right = sound.at(place, 1) * fade
        place += step
      }
      if (lastFade > 0f) {
        left += sound.at(last, 0) * lastFade
        right += sound.at(last, 1) * lastFade
        last += step
        lastFade -= fadeStep
      }
      out[frame * 2] = left
      out[frame * 2 + 1] = right
    }
  }

  /** Where the next frame comes from: on from the last, or somewhere else. */
  private fun decide() {
    since += step
    if (doing == Doing.HOLDING && moved && since >= PIECE_MS) {
      moved = false
      piece = true
      jump(if (held == TrimEnd.START) from else maxOf(0.0, to - PIECE_MS))
      return
    }
    val over = place >= lengthMs || (place >= to && (doing == Doing.HOLDING || stops))
    if (place >= 0 && over) {
      jump(NOWHERE)
      quiet = 0.0
      if (doing == Doing.PLAYING) doing = Doing.NOTHING
    }
    if (doing == Doing.HOLDING && held == TrimEnd.FINISH && place < 0) {
      quiet += step
      // After a piece from under a finger that has stopped moving, the whole ending comes sooner.
      if (quiet >= if (piece) PIECE_MS else GAP_MS) {
        piece = false
        jump(maxOf(0.0, to - LEAD_MS))
      }
    }
  }

  private fun jump(ms: Double) {
    if (place >= 0 && fade > 0f) {
      last = place
      lastFade = fade
    }
    place = ms
    fade = 0f
    since = 0.0
  }
}
