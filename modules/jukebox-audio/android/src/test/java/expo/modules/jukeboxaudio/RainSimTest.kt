package expo.modules.jukeboxaudio

import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.IdentityHashMap
import kotlin.math.abs

/**
 * Kayra's rules for the rain on Rainy glass (5 Dec), each of which the
 * agreed preview was changed to keep, kept here as the drops run: a few
 * minutes of rain on an upright pane, looked at after every step.
 */
class RainSimTest {
  private fun rain(seed: Int = 9) = RainSim(RainSim.SHORT, RainSim.SHORT * 2.2f, seed).also { it.warm() }

  private fun all(sim: RainSim) = sim.statics + sim.draining + sim.sliders

  @Test
  fun aRunningDropOnlyEverGrowsStraighter() {
    for (seed in 1..3) {
      val sim = rain(seed)
      val leans = IdentityHashMap<RainSim.Drop, Float>()
      repeat(3_000) {
        sim.step(RainSim.STEP_S)
        for (drop in sim.sliders) {
          val was = leans[drop]
          // Never more crooked than it was: gravity only takes its slant away.
          if (was != null) assertTrue("slant grew from $was to ${drop.lean}", abs(drop.lean) <= abs(was) + 1e-6f)
          leans[drop] = drop.lean
        }
      }
    }
  }

  @Test
  fun nothingComesOrGoesAtOnce() {
    val sim = rain()
    // The pane as it is after raining a while: these were there already.
    var before = IdentityHashMap<RainSim.Drop, FloatArray>().also { for (drop in all(sim)) it[drop] = floatArrayOf(drop.shown(), drop.r, drop.y) }
    repeat(3_000) {
      sim.step(RainSim.STEP_S)
      val now = IdentityHashMap<RainSim.Drop, FloatArray>()
      for (drop in all(sim)) {
        // A drop new on the pane is still swelling in.
        if (drop !in before && drop.into == null) assertTrue("came in whole", drop.shown() < 1f)
        now[drop] = floatArrayOf(drop.shown(), drop.r, drop.y)
      }
      for ((drop, was) in before) {
        if (drop in now) continue
        // Gone: dried away to nothing, drained away to nothing, or run off the foot of the pane.
        val dried = was[0] <= 0.05f
        val drained = was[1] < 0.6f
        val ranOff = was[2] > sim.h
        assertTrue("went at once: shown ${was[0]}, size ${was[1]}, at ${was[2]}", dried || drained || ranOff)
      }
      before = now
    }
  }

  @Test
  fun onlyAHeavyDropRuns() {
    val sim = rain()
    var resting = IdentityHashMap<RainSim.Drop, Float>()
    repeat(3_000) {
      sim.step(RainSim.STEP_S)
      for (drop in sim.sliders) {
        val was = resting[drop] ?: continue
        // It came to run from rest: it was heavy enough, or became so taking up another (less a bead it may have left already).
        assertTrue("ran at $was", drop.r >= RainSim.HEAVY - 0.13f || was >= RainSim.HEAVY)
      }
      resting = IdentityHashMap<RainSim.Drop, Float>().also { for (drop in sim.statics) it[drop] = drop.r }
    }
  }

  @Test
  fun noDropGrowsPastTheLargestAndThePaneNeverFillsUp() {
    val sim = rain()
    var most = 0
    repeat(9_000) {
      sim.step(RainSim.STEP_S)
      for (drop in all(sim)) assertTrue("grew to ${drop.r}", drop.r <= RainSim.BIGGEST + 1e-4f)
      most = maxOf(most, sim.statics.size)
    }
    // Five minutes of rain: drops keep coming, and running ones and drying keep the pane from filling.
    assertTrue("as many as $most on the pane at once", most < 400)
  }

  @Test
  fun dropsRunNowAndThen() {
    val sim = rain()
    var seen = 0
    repeat(1_800) {
      sim.step(RainSim.STEP_S)
      if (sim.sliders.isNotEmpty()) seen++
    }
    // Over a minute, drops are running much of the time: the rain is seen to move.
    assertTrue("running in only $seen steps of 1800", seen > 600)
  }
}
