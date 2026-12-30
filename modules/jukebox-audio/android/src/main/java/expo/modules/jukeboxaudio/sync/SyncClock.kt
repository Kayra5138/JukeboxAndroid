package expo.modules.jukeboxaudio.sync

/**
 * The hybrid logical clock the change log is ordered by (docs/sync-protocol.md
 * §5.1): wall-clock milliseconds and a counter, written "<ms>.<counter>", so
 * that what one device does after seeing another's change sorts after it
 * even where the two clocks disagree.
 */
internal data class Hlc(val ms: Long, val counter: Int) : Comparable<Hlc> {
  override fun compareTo(other: Hlc): Int = compareValuesBy(this, other, { it.ms }, { it.counter })

  override fun toString() = "$ms.$counter"

  /** The clock of a change made now, at [now] by the wall clock, after this. */
  fun tick(now: Long): Hlc {
    val ms = maxOf(now, this.ms)
    if (ms != this.ms) return Hlc(ms, 0)
    // Past what the counter may hold: the next millisecond, as both sides agree (§5.1).
    return if (counter < MAX_COUNTER) Hlc(ms, counter + 1) else Hlc(ms + 1, 0)
  }

  /** The clock after seeing [received]: the later of the two, so that what is done next sorts after it. */
  fun seen(received: Hlc): Hlc = maxOf(this, received)

  companion object {
    const val MAX_COUNTER = 65_535

    fun parse(text: String): Hlc? {
      val dot = text.indexOf('.')
      if (dot <= 0) return null
      val ms = text.substring(0, dot).toLongOrNull() ?: return null
      val counter = text.substring(dot + 1).toIntOrNull()?.takeIf { it in 0..MAX_COUNTER } ?: return null
      return Hlc(ms, counter)
    }
  }
}
