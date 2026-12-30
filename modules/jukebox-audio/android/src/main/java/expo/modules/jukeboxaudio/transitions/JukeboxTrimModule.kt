package expo.modules.jukeboxaudio.transitions

import android.content.Context
import android.os.Handler
import android.os.Looper
import expo.modules.jukeboxaudio.game.Decode
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * What the app asks of trimming (28 Dec): the trims handed to the player, and
 * what the card that sets them draws and plays. A module of its own, as
 * `JukeboxAudio`'s definition is one function as long as the JVM allows.
 */
class JukeboxTrimModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("JukeboxTrim")

    /** Whether the card's song is being heard: begun, or come to its end. */
    Events("onHearing")

    OnActivityEntersBackground { TrimEar.open?.reader?.stop() }
    OnDestroy { shut() }

    /** Every song's trim, as the app has them now: kept for the service, and put into the queue it has. See [Trims]. */
    AsyncFunction("setTrimsAsync") { trims: Map<String, Map<String, Any?>> ->
      val changed = Trims.write(
        context,
        trims.mapValues { (_, one) -> Trim((one["from"] as Number).toLong(), (one["to"] as? Number)?.toLong()) }
      )
      if (changed.isNotEmpty()) Handler(Looper.getMainLooper()).post { TrimWatches.running?.changed(changed) }
    }

    /**
     * Where the song's sound begins and ends, and its length as it is
     * decoded, for the card to propose. Null where it cannot be decoded.
     * Seconds of work for anything but an MP3, off every thread that anybody
     * waits on.
     */
    AsyncFunction("songShapeAsync") Coroutine { trackId: String ->
      withContext(Dispatchers.Default) {
        Decode.song(context, trackId)?.let { song ->
          val sound = SongShape.sound(song.samples, song.rate)
          mapOf(
            "durationMs" to song.durationMs.toDouble(),
            "soundFromMs" to sound?.first?.toDouble(),
            "soundToMs" to sound?.second?.toDouble()
          )
        }
      }
    }

    /** The song made ready to be heard and drawn: see [TrimEar]. One at a time, shut by `shut`. */
    AsyncFunction("openAsync") { trackId: String, lengthMs: Double ->
      shut()
      TrimEar.open = TrimEar(context, trackId, lengthMs) { heard -> runCatching { sendEvent("onHearing", mapOf("heard" to heard)) } }
    }
    AsyncFunction("shutAsync") { shut() }

    // Said as a finger moves, so not waited for by turns: each only leaves word for the thread that plays.
    Function("hold") { end: String, from: Double, to: Double -> TrimEar.open?.hear { hold(named(end), from, to) } }
    Function("letGo") { TrimEar.open?.reader?.letGo() }
    Function("hear") { end: String, from: Double, to: Double -> TrimEar.open?.hear { hear(named(end), from, to) } }
    Function("ends") { from: Double, to: Double -> TrimEar.open?.reader?.ends(from, to) }
    Function("play") { ms: Double -> TrimEar.open?.hear { play(ms) } }
    Function("stop") { TrimEar.open?.reader?.stop() }
    /** Where in the song it is being heard, or less than nought. */
    Function("place") { TrimEar.open?.reader?.at ?: -1.0 }

    View(TrimWaveView::class) {
      Name("TrimWaveView")
      Prop("from") { view: TrimWaveView, ms: Double -> view.setFrom(ms) }
      Prop("to") { view: TrimWaveView, ms: Double -> view.setTo(ms) }
      Prop("whole") { view: TrimWaveView, ms: Double -> view.setWhole(ms) }
      Prop("around") { view: TrimWaveView, ms: Double -> view.setAround(ms) }
      Prop("span") { view: TrimWaveView, ms: Double -> view.setSpan(ms) }
      Prop("colour") { view: TrimWaveView, colour: Int -> view.setColour(colour) }
      Prop("line") { view: TrimWaveView, colour: Int -> view.setLine(colour) }
    }
  }

  private fun named(end: String) = if (end == "to") TrimEnd.FINISH else TrimEnd.START

  @Synchronized
  private fun shut() {
    val was = TrimEar.open
    TrimEar.open = null
    was?.close()
  }
}
