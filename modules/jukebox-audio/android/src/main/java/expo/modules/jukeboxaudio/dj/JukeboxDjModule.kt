package expo.modules.jukeboxaudio.dj

import android.content.pm.ActivityInfo
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/**
 * The DJ screen's decks, their output and their views (a prototype, 8 Dec).
 *
 * A module of its own: the player's had grown past what one method of the
 * JVM may hold, and the DJ screen shares nothing with it but the phone's
 * speaker. A build from before it is a build without it, and JavaScript
 * asks for it by name.
 */
class JukeboxDjModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val io = CoroutineScope(Dispatchers.IO + SupervisorJob())

  override fun definition() = ModuleDefinition {
    Name("JukeboxDj")

    // The record on the DJ screen's deck, turned by a finger: see [PlatterView].
    View(PlatterView::class) {
      Name("PlatterView")
      Prop("side") { view: PlatterView, side: Int -> view.setSide(side) }
      Prop("cover") { view: PlatterView, uri: String? -> view.setCover(uri) }
      Prop("accent") { view: PlatterView, colour: String? -> view.setAccent(colour) }
    }
    // A deck's song as its loudness, near where it plays and whole: see [WaveView].
    View(WaveView::class) {
      Name("WaveView")
      Prop("side") { view: WaveView, side: Int -> view.setSide(side) }
      Prop("colour") { view: WaveView, colour: String? -> view.setColour(colour) }
      Prop("accent") { view: WaveView, colour: String? -> view.setAccent(colour) }
      Prop("ground") { view: WaveView, colour: String? -> view.setGround(colour) }
    }

    // Both decks near where they play, one over the other, the big timeline: see [NearWavesView].
    View(NearWavesView::class) {
      Name("NearWavesView")
      Prop("colours") { view: NearWavesView, colours: List<String> -> view.setColours(colours) }
      Prop("accent") { view: NearWavesView, colour: String? -> view.setAccent(colour) }
      Prop("ground") { view: NearWavesView, colour: String? -> view.setGround(colour) }
    }

    /*
      The DJ screen (a prototype, 8 Dec): two decks mixed into one output of
      its own (see [Mixer]), opened with the screen and let go of with it,
      the screen held on its side while it is open.
    */
    Function("djOpen") {
      Mixer.open(context)
      appContext.currentActivity?.let { activity ->
        activity.runOnUiThread { activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE }
      }
    }

    // The mix kept from now (see [MixRecorder]).
    Function("djRecordStart") {
      MixRecorder.start(context, Mixer.outRate)
    }

    // The mix stopped and put among the phone's music; its name, or null where nothing was kept.
    AsyncFunction("djRecordStopAsync") {
      MixRecorder.stop(context)
    }.runOnQueue(io)

    Function("djRecording") {
      mapOf("recording" to MixRecorder.recording, "seconds" to MixRecorder.frames / MixRecorder.rate)
    }

    Function("djClose") {
      // Left with the mix still being kept: kept as it is, not lost.
      if (MixRecorder.recording) MixRecorder.stop(context)
      Mixer.close()
      appContext.currentActivity?.let { activity ->
        activity.runOnUiThread { activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED }
      }
    }

    // A song on a deck, decoded into memory as it plays; loaded when a second of it is, or the whole if shorter.
    AsyncFunction("djLoadAsync") { side: Int, trackId: String ->
      val deck = Mixer.load(context, side.coerceIn(0, 1), trackId)
      val until = System.currentTimeMillis() + 20_000
      while (!deck.failed && !deck.decoded && deck.ready < deck.songRate && System.currentTimeMillis() < until) Thread.sleep(20)
      if (deck.failed || deck.ready == 0) {
        Mixer.unload(side.coerceIn(0, 1), deck)
        throw IllegalStateException("The song could not be read")
      }
      deck.durationMs
    }.runOnQueue(io)

    Function("djPlay") { side: Int, on: Boolean ->
      Mixer.play(side.coerceIn(0, 1), on)
    }

    // Both decks played or stopped at once.
    Function("djPlayBoth") { on: Boolean ->
      Mixer.playBoth(on)
    }

    // Kept to the other deck's tempo, and put in step with its beat as it is switched on; false where the two are too far apart in tempo.
    Function("djSync") { side: Int, on: Boolean ->
      val at = side.coerceIn(0, 1)
      val deck = Mixer.decks.get(at) ?: return@Function false
      if (!on) {
        deck.synced = false
        return@Function true
      }
      if (!Mixer.align(at)) return@Function false
      deck.synced = true
      true
    }

    // A knob of a deck on the mixer, 0 to 1 with the middle where it does nothing: "bass", "mid" or "filter".
    Function("djEq") { side: Int, knob: String, value: Double ->
      val eq = Mixer.eqs[side.coerceIn(0, 1)]
      val turned = value.coerceIn(0.0, 1.0)
      when (knob) {
        "bass" -> eq.bass = turned
        "mid" -> eq.mid = turned
        "filter" -> eq.filter = turned
      }
    }

    Function("djTempo") { side: Int, tempo: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.tempo = tempo.coerceIn(0.5, 1.5)
    }

    // A song's tempo put right: read at half its speed or twice it, or tapped.
    Function("djSetBpm") { side: Int, bpm: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.setBpm(bpm)
    }

    // A deck played at so many beats a minute; one kept to it follows.
    Function("djPlayAt") { side: Int, bpm: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.playAt(bpm)
    }

    // A loop of so many beats from the nearest beat: the Loop button.
    Function("djLoopHere") { side: Int, beats: Int ->
      Mixer.decks.get(side.coerceIn(0, 1))?.loopHere(beats.coerceIn(1, 64))
    }

    // A loop between two places in the song, its ends on the nearest beats, played from its start: drawn on the whole song.
    Function("djLoopBetween") { side: Int, startMs: Double, endMs: Double ->
      val deck = Mixer.decks.get(side.coerceIn(0, 1)) ?: return@Function
      deck.loopBetween(startMs / 1000 * deck.songRate, endMs / 1000 * deck.songRate, jump = true)
    }

    Function("djLoopOff") { side: Int ->
      Mixer.decks.get(side.coerceIn(0, 1))?.endLoop()
    }

    // The effect a deck's pad plays: "echo", "pingpong", "flanger", "phaser", "reverb", "slicer", "brake" or "reverse".
    Function("djFx") { side: Int, kind: String ->
      Mixer.fxs[side.coerceIn(0, 1)].kind = DeckFx.Kind.entries.firstOrNull { it.name.equals(kind, ignoreCase = true) } ?: DeckFx.Kind.ECHO
    }

    // A finger on a deck's pad, or off it, and where: across and up, each 0 to 1.
    Function("djPad") { side: Int, on: Boolean, x: Double, y: Double ->
      val fx = Mixer.fxs[side.coerceIn(0, 1)]
      fx.x = x.coerceIn(0.0, 1.0)
      fx.y = y.coerceIn(0.0, 1.0)
      fx.on = on
    }

    // How far the tempo faders reach either way, as a share: 0.08, 0.16 or 0.5.
    Function("djRange") { range: Double ->
      Mixer.setRange(range)
    }

    // Whether a deck played faster or slower keeps its pitch.
    Function("djKeyLock") { on: Boolean ->
      Mixer.keyLock = on
    }

    // The library's tempos found in the background while the screen is open: see [BpmScan].
    Function("djScan") { trackIds: List<String> ->
      BpmScan.scan(context, trackIds)
    }

    Function("djScanStop") {
      BpmScan.stop()
    }

    Function("djScanned") {
      mapOf("done" to BpmScan.done, "total" to BpmScan.total)
    }

    // Every tempo found, by track id; 0 where no beat was found.
    AsyncFunction("djFoundBpmsAsync") {
      BpmScan.all(context)
    }.runOnQueue(io)

    // A bend button held, -1 back or 1 on, or let go, 0.
    Function("djBend") { side: Int, way: Int ->
      Mixer.decks.get(side.coerceIn(0, 1))?.bend = way.coerceIn(-1, 1)
    }

    // Both decks at one tempo going from A's to B's as the crossfader goes.
    Function("djBlend") { on: Boolean ->
      Mixer.setBlend(on)
    }

    // The first beat moved by so many milliseconds; where it is now, to be kept with the song.
    Function("djGridShift") { side: Int, byMs: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.shiftGrid(byMs)
    }

    // The first beat of a bar said to be where the deck is; where the first beat is now, to be kept with the song.
    Function("djGridHere") { side: Int ->
      Mixer.decks.get(side.coerceIn(0, 1))?.gridHere()
    }

    // The first beat where it was said to be on an earlier day.
    Function("djSetFirstBeat") { side: Int, ms: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.setFirstBeat(ms)
    }

    // Where a hot cue goes if set now, in milliseconds, or null with no deck.
    Function("djCueHere") { side: Int ->
      Mixer.decks.get(side.coerceIn(0, 1))?.cueHere()
    }

    // To a hot cue, in step where quantize is on.
    Function("djToCue") { side: Int, ms: Double ->
      Mixer.decks.get(side.coerceIn(0, 1))?.toCue(ms)
    }

    // Whether loops and hot cues are put on the beat.
    Function("djQuantize") { on: Boolean ->
      Mixer.quantize = on
    }

    // Every key heard, by track id; -1 where none was.
    AsyncFunction("djFoundKeysAsync") {
      BpmScan.allKeys(context)
    }.runOnQueue(io)

    Function("djVolume") { side: Int, volume: Double ->
      Mixer.volumes[side.coerceIn(0, 1)] = volume.coerceIn(0.0, 1.0)
    }

    Function("djAcross") { across: Double ->
      Mixer.across = across.coerceIn(0.0, 1.0)
    }

    Function("djStatus") { side: Int ->
      val deck = Mixer.decks.get(side.coerceIn(0, 1)) ?: return@Function null
      mapOf(
        "atMs" to (deck.at * 1000 / deck.songRate).toLong(),
        "durationMs" to deck.durationMs,
        "decoded" to deck.decoded,
        "playing" to deck.playing,
        "speed" to deck.speed,
        "tempo" to deck.tempo,
        "bpm" to deck.bpm,
        "playingBpm" to deck.playingBpm,
        "beat" to deck.beatOfBar(deck.at * 1000 / deck.songRate),
        "synced" to deck.synced,
        "bend" to deck.bend,
        "key" to deck.key,
        "looping" to deck.looping,
        "loopStartMs" to deck.loopStart * 1000 / deck.songRate,
        "loopEndMs" to deck.loopEnd * 1000 / deck.songRate,
      )
    }

    Function("djOutput") {
      mapOf(
        "bufferMs" to Mixer.bufferFrames * 1000.0 / Mixer.outRate,
        "underruns" to Mixer.underruns,
        "fast" to Mixer.fast,
      )
    }

    // Left with the screen still open, as when the app is closed: nothing is to keep playing behind it.
    OnDestroy {
      BpmScan.stop()
      if (MixRecorder.recording) runCatching { MixRecorder.stop(context) }
      Mixer.close()
    }
  }
}
