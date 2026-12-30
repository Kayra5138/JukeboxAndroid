package expo.modules.jukeboxaudio

import expo.modules.jukeboxaudio.spectrum.SpectrumView
import expo.modules.jukeboxaudio.spectrum.TonearmView
import android.Manifest
import android.net.Uri
import android.os.Build
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.jukeboxaudio.sleep.ShakeToExtend
import expo.modules.jukeboxaudio.sleep.SleepTimers
import expo.modules.jukeboxaudio.transitions.Crossfades
import expo.modules.jukeboxaudio.equalizer.ParametricSettings
import expo.modules.jukeboxaudio.loudness.Loudness
import expo.modules.jukeboxaudio.transitions.TransitionStore
import expo.modules.jukeboxaudio.widget.JukeboxWidget
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.withContext
import java.lang.ref.WeakReference

/**
 * Where a backup's pictures wait between being opened and being imported.
 *
 * In the cache, so that a backup opened and then not imported costs nothing
 * that the system will not clear away by itself.
 */
private const val BACKUP_STAGING = "backup-import"

/** Permission that grants access to audio files created by other apps. */
private val AUDIO_PERMISSION =
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
    Manifest.permission.READ_MEDIA_AUDIO
  } else {
    Manifest.permission.READ_EXTERNAL_STORAGE
  }

/** Shape Expo's permission helpers produce, for the versions that have nothing to ask. */
private val ALWAYS_GRANTED = mapOf(
  "status" to "granted",
  "expires" to "never",
  "granted" to true,
  "canAskAgain" to true
)

class JukeboxAudioModule : Module() {
  /** The tapes whose file could not be read for its chapters since the app started: not tried again until it starts again. */
  private val unreadChapters = java.util.Collections.synchronizedSet(HashSet<String>())

  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var player: PlayerController? = null
  private var destroyed = false
  private var remover: AppContextActivityResultLauncher<DeleteRequest.Input, Boolean>? = null
  private var imagePicker: AppContextActivityResultLauncher<ImagePicker.Input, String?>? = null
  private var backupSave: AppContextActivityResultLauncher<BackupSave.Input, String?>? = null
  private var backupOpen: AppContextActivityResultLauncher<BackupOpen.Input, String?>? = null
  private var textSave: AppContextActivityResultLauncher<TextSave.Input, String?>? = null
  private var backupFolderPick: AppContextActivityResultLauncher<BackupFolderPick.Input, String?>? = null
  private var audioOpen: AppContextActivityResultLauncher<AudioFilesOpen.Input, List<String>>? = null
  private var historyOpen: AppContextActivityResultLauncher<HistoryFilesOpen.Input, List<String>>? = null

  /**
   * Scanning a library, extracting a cover and downloading three hundred
   * megabytes all happen here rather than on the queue Expo hands out, which is
   * a single thread shared by every Expo module in the app. Left on it, one
   * download stalls the database, the position poll and every playback command
   * behind it — the seek bar freezes and play/pause stops answering.
   */
  private val io = CoroutineScope(Dispatchers.IO + SupervisorJob())

  /*
    The small copies of the covers, two at a time: a wall of covers coming up
    asks for a few hundred at once, and a cheap phone has few cores to spare
    from drawing it.
  */
  @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
  private val thumbing = CoroutineScope(Dispatchers.IO.limitedParallelism(2) + SupervisorJob())

  /** The covers a backup refers to, by name, looked for in the app's own artwork folder and nowhere else. */
  private fun backupPictures(names: List<String>): List<java.io.File> {
    val home = java.io.File(context.filesDir, "album-artwork")
    return names.filter(BackupArchive::safeName).map { java.io.File(home, it) }
  }

  override fun definition() = ModuleDefinition {
    Name("JukeboxAudio")
    Constant("buildTimestamp") { BuildConfig.BUILD_TIMESTAMP }

    // A bar's glass, the strip of the list under it out of focus: see [FrostView].
    View(FrostView::class) {
      Name("FrostView")
      Prop("targetId") { view: FrostView, id: Int? -> view.setTargetId(id) }
      Prop("radius") { view: FrostView, pixels: Float -> view.setRadius(pixels) }
      Prop("overlay") { view: FrostView, colour: Int -> view.setOverlay(colour) }
      Prop("lens") { view: FrostView, lens: List<Float>? -> view.setLens(lens) }
      Prop("behindId") { view: FrostView, id: Int? -> view.setBehindId(id) }
      Prop("alone") { view: FrostView, alone: Boolean -> view.setAlone(alone) }
    }
    // The arm over a record in the player: see [TonearmView].
    View(TonearmView::class) {
      Name("TonearmView")
      Prop("turn") { view: TonearmView, degrees: Float -> view.setTurn(degrees) }
    }
    // The music as it is heard, over the cover in the player: see [SpectrumView].
    View(SpectrumView::class) {
      Name("SpectrumView")
      Prop("mode") { view: SpectrumView, mode: String -> view.setMode(mode) }
      Prop("active") { view: SpectrumView, on: Boolean -> view.setActive(on) }
      Prop("colour") { view: SpectrumView, colour: String -> view.setColour(colour) }
      Prop("room") { view: SpectrumView, room: List<Float> -> if (room.size == 2) view.setRoom(room[0], room[1]) }
      Prop("ring") { view: SpectrumView, ring: List<Float> -> if (ring.size == 2) view.setRing(ring[0], ring[1]) }
      Prop("inset") { view: SpectrumView, inset: List<Float> -> if (inset.size == 2) view.setInset(inset[0], inset[1]) }
      Prop("shade") { view: SpectrumView, on: Boolean -> view.setShade(on) }
      Prop("strength") { view: SpectrumView, share: Float -> view.setStrength(share) }
      Prop("target") { view: SpectrumView, place: List<Float> -> view.setTarget(place) }
      Prop("colours") { view: SpectrumView, colours: List<String> -> view.setColours(colours) }
      Prop("round") { view: SpectrumView, on: Boolean -> view.setRound(on) }
      Prop("corner") { view: SpectrumView, points: Float -> view.setCorner(points) }
    }
    // What is under a sheet or a screen of glass, out of focus: see [VeilView].
    View(VeilView::class) {
      Name("VeilView")
      Prop("blur") { view: VeilView, points: Float -> view.setBlur(points) }
      Prop("dim") { view: VeilView, light: Float -> view.setDim(light) }
    }
    // What it holds, fading to nothing down its height: see [FadeView].
    View(FadeView::class) {
      Name("FadeView")
      Prop("from") { view: FadeView, share: Float -> view.setFrom(share) }
      Prop("to") { view: FadeView, share: Float -> view.setTo(share) }
      Prop("till") { view: FadeView, share: Float -> view.setTill(share) }
      Prop("start") { view: FadeView, share: Float -> view.setStart(share) }
      Prop("across") { view: FadeView, on: Boolean -> view.setAcross(on) }
    }
    // Beams and ribbons over Cover glass's sky: see [SkyPatternView].
    View(SkyPatternView::class) {
      Name("SkyPatternView")
      Prop("pattern") { view: SkyPatternView, json: String? -> view.setPattern(json) }
    }
    // Rain on the window in front of Rainy glass's picture: see [RainView].
    View(RainView::class) {
      Name("RainView")
      Prop("picture") { view: RainView, uri: String? -> view.setPicture(uri) }
      Prop("across") { view: RainView, share: Float -> view.setAcross(share) }
      Prop("down") { view: RainView, share: Float -> view.setDown(share) }
      Prop("active") { view: RainView, on: Boolean -> view.setActive(on) }
    }
    // A pattern under a recap card's writing: see [GroundView].
    View(GroundView::class) {
      Name("GroundView")
      Prop("kind") { view: GroundView, kind: String? -> view.setKind(kind) }
      Prop("ink") { view: GroundView, colour: String? -> view.setInk(colour) }
      Prop("shade") { view: GroundView, colour: String? -> view.setShade(colour) }
      Prop("deep") { view: GroundView, colour: String? -> view.setDeep(colour) }
      Prop("values") { view: GroundView, values: List<Double> -> view.setValues(values) }
      Prop("seed") { view: GroundView, seed: String? -> view.setSeed(seed) }
    }
    // The picture of a kind of listener on the recap: see [EmblemView].
    View(EmblemView::class) {
      Name("EmblemView")
      Prop("kind") { view: EmblemView, kind: String? -> view.setKind(kind) }
      Prop("pictures") { view: EmblemView, uris: List<String?> -> view.setPictures(uris) }
      Prop("share") { view: EmblemView, share: Float -> view.setShare(share) }
      Prop("accent") { view: EmblemView, colour: String? -> view.setAccent(colour) }
    }
    // The golden spiral over the recap's golden rectangle, as one line: see [SpiralView].
    View(SpiralView::class) {
      Name("SpiralView")
      Prop("turns") { view: SpiralView, count: Int -> view.setTurns(count) }
      Prop("inset") { view: SpiralView, points: Float -> view.setInset(points) }
      Prop("line") { view: SpiralView, points: Float -> view.setLine(points) }
      Prop("gold") { view: SpiralView, colour: String? -> view.setGold(colour) }
      Prop("glow") { view: SpiralView, colour: String? -> view.setGlow(colour) }
      Prop("light") { view: SpiralView, colour: String? -> view.setLight(colour) }
    }
    // A row of a close wall of covers, drawn as one: see [CoverRowView].
    View(CoverRowView::class) {
      Name("CoverRowView")
      Prop("covers") { view: CoverRowView, uris: List<String?> -> view.setCovers(uris) }
      Prop("cell") { view: CoverRowView, points: Float -> view.setCell(points) }
      Prop("gap") { view: CoverRowView, points: Float -> view.setGap(points) }
      Prop("pad") { view: CoverRowView, points: Float -> view.setPad(points) }
      Prop("fill") { view: CoverRowView, colour: Int -> view.setFill(colour) }
    }
    // What scrolls under the bars, kept as a record for them to blur: see [FrostTargetView].
    View(FrostTargetView::class) {
      Name("FrostTargetView")
    }

    // A ring drawn round some of the artists' map with a finger: see [LassoView].
    View(LassoView::class) {
      Name("LassoView")
      Events("onLasso")
      Prop("colour") { view: LassoView, colour: String -> view.setColour(colour) }
      Prop("clear") { view: LassoView, at: Int -> view.setClear(at) }
    }

    // A part of a long page, left out of the drawing while it is well off the screen: see [FarView].
    View(FarView::class) { Name("FarView") }

    // What is in it left standing and laid out, and, shut, not drawn: see [CurtainView].
    View(CurtainView::class) {
      Name("CurtainView")
      Prop("shut") { view: CurtainView, shut: Boolean -> view.setShut(shut) }
      Prop("warm") { view: CurtainView, warm: Boolean -> view.setWarm(warm) }
    }

    Events("onTrackChange", "onPlaybackStateChange", "onQueueEnded", "onPlaybackError", "onQueueReplaced",
      "onSleepTimerChange", "onRepeatModeChange", "onOpenPlayer", "onPlaybackParamsChange", "onOpenAudio", "onSharedText")

    /*
      The widget's cover, pressed while the app was already running. The app
      is brought forward with the same activity, which is handed the intent
      here rather than started again; the request is taken off it, so that it
      is answered once.
    */
    OnNewIntent { intent ->
      if (intent.getBooleanExtra(JukeboxWidget.OPEN_PLAYER, false)) {
        intent.removeExtra(JukeboxWidget.OPEN_PLAYER)
        sendEvent("onOpenPlayer", emptyMap<String, Any?>())
      }
      // A sound file opened with the app, or shared to it, while it was running: see [OpenedAudio].
      val opened = OpenedAudio.take(intent)
      if (opened.isNotEmpty()) sendEvent("onOpenAudio", mapOf("uris" to opened))
      // Words shared to it while it was running, a song's link among them: see [SharedText].
      SharedText.take(intent)?.let { sendEvent("onSharedText", mapOf("text" to it)) }
    }

    /*
      The phone's volume for music, as a step and the most there are: for
      pulling the bar of what is playing sideways to set it, where that is
      what it is set to do. Set without the phone's own slider over it, as
      the bar shows how loud itself.
    */
    Function("musicVolume") {
      val audio = context.getSystemService(android.content.Context.AUDIO_SERVICE) as android.media.AudioManager
      listOf(audio.getStreamVolume(android.media.AudioManager.STREAM_MUSIC), audio.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC))
    }
    /*
      How far the camera's cutout reaches in from the left and the right edge
      of the window as it is turned, in pixels: the part of the screen's
      sides that is only the camera, and not the bar of the phone's buttons,
      which the app keeps clear of. Sideways the app lays itself out the same
      whichever way it is turned, over the camera either way (28 Nov, Kayra).
    */
    Function("cutoutSides") {
      val cutout = appContext.currentActivity?.window?.decorView?.rootWindowInsets?.displayCutout
      listOf(cutout?.safeInsetLeft ?: 0, cutout?.safeInsetRight ?: 0)
    }
    Function("setMusicVolume") { step: Int ->
      val audio = context.getSystemService(android.content.Context.AUDIO_SERVICE) as android.media.AudioManager
      val most = audio.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC)
      audio.setStreamVolume(android.media.AudioManager.STREAM_MUSIC, step.coerceIn(0, most), 0)
    }

    /** The sound files the app was started to open or was shared, once: see [OpenedAudio]. */
    Function("takeOpenedAudio") {
      OpenedAudio.take(appContext.currentActivity?.intent)
    }

    /** Words shared to the app that started it, a song's link among them: see [SharedText]. */
    Function("takeSharedText") {
      SharedText.take(appContext.currentActivity?.intent)
    }

    /** Whether YouTube Music's and Spotify's song links come to the app when tapped, by address; null before Android 12: see [ForeignLinks]. */
    Function("foreignLinksOpen") {
      val context = appContext.reactContext ?: return@Function null
      ForeignLinks.state(context)
    }

    /** The app's "Open by default" screen, where those addresses are added: see [ForeignLinks]. */
    Function("openLinkSettings") {
      val context = appContext.currentActivity ?: appContext.reactContext ?: return@Function false
      ForeignLinks.openSettings(context)
    }

    /** A sound file opened with the app made ready to play: see [OpenedAudio.read]. */
    AsyncFunction("readOpenedAudioAsync") Coroutine { address: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("No context")
      withContext(Dispatchers.IO) { OpenedAudio.read(context, address) }
    }

    /**
     * Whether the app was opened from the widget's cover, asking for the
     * player. True once: the request is taken off the intent as it is read.
     * For an app that was started by the press, which has no JavaScript
     * listening yet when the intent arrives; see [OnNewIntent] above for one
     * that was already running.
     */
    Function("takeOpenPlayer") {
      val intent = appContext.currentActivity?.intent ?: return@Function false
      val asked = intent.getBooleanExtra(JukeboxWidget.OPEN_PLAYER, false)
      if (asked) intent.removeExtra(JukeboxWidget.OPEN_PLAYER)
      asked
    }

    OnCreate {
      destroyed = false
      // Held weakly on purpose. The listener lives for as long as the media
      // session does, so a direct reference would pin the module past its own
      // teardown; and release() is posted to the main thread, so there is a
      // window after OnDestroy in which a Media3 callback can still arrive.
      val self = WeakReference(this@JukeboxAudioModule)
      PlayerController(context) { name, payload ->
        self.get()?.takeUnless { it.destroyed }?.sendEvent(name, payload)
      }
        .also { player = it }
        .connect()
      // Left in place when this module goes: it holds nothing but the weak
      // reference, and a module made after this one will have put its own
      // here by the time this one is torn down.
      SleepTimers.listener = { state ->
        self.get()?.takeUnless { it.destroyed }?.sendEvent("onSleepTimerChange", state)
      }
    }

    RegisterActivityContracts {
      imagePicker = registerForActivityResult(ImagePicker())
      backupSave = registerForActivityResult(BackupSave())
      backupOpen = registerForActivityResult(BackupOpen())
      textSave = registerForActivityResult(TextSave())
      backupFolderPick = registerForActivityResult(BackupFolderPick())
      audioOpen = registerForActivityResult(AudioFilesOpen())
      historyOpen = registerForActivityResult(HistoryFilesOpen())
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        remover = registerForActivityResult(DeleteRequest())
      }
    }

    OnDestroy {
      destroyed = true
      player?.release()
      player = null
      imagePicker = null
      backupSave = null
      backupOpen = null
      textSave = null
      backupFolderPick = null
      audioOpen = null
      historyOpen = null
      io.cancel()
      thumbing.cancel()
    }

    // ---- library ----

    AsyncFunction("getPermissionsAsync") { promise: Promise ->
      Permissions.getPermissionsWithPermissionsManager(appContext.permissions, promise, AUDIO_PERMISSION)
    }

    AsyncFunction("requestPermissionsAsync") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, AUDIO_PERMISSION)
    }

    // Kept apart from the audio permission because they fail differently: no
    // audio permission means an empty library, while no notification permission
    // means a foreground service playing with no controls anywhere on screen.
    AsyncFunction("getNotificationPermissionsAsync") { promise: Promise ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Permissions.getPermissionsWithPermissionsManager(
          appContext.permissions,
          promise,
          Manifest.permission.POST_NOTIFICATIONS
        )
      } else {
        promise.resolve(ALWAYS_GRANTED)
      }
    }

    AsyncFunction("requestNotificationPermissionsAsync") { promise: Promise ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Permissions.askForPermissionsWithPermissionsManager(
          appContext.permissions,
          promise,
          Manifest.permission.POST_NOTIFICATIONS
        )
      } else {
        promise.resolve(ALWAYS_GRANTED)
      }
    }

    AsyncFunction("queryTracksAsync") { rootFolder: String ->
      MediaStoreLibrary.queryTracks(context, rootFolder)
    }.runOnQueue(io)

    // Whether the library is as it was, without reading it: see LibraryStamp.
    AsyncFunction("libraryStampAsync") { rootFolder: String ->
      MediaStoreLibrary.stamp(context, rootFolder)
    }.runOnQueue(io)

    AsyncFunction("queryTrackAsync") { trackId: String, rootFolder: String ->
      MediaStoreLibrary.queryTrack(context, trackId, rootFolder)
    }.runOnQueue(io)

    /*
      The play-along chart for a song, made if it has not been made before.

      On the io queue because making one decodes the whole recording and looks
      at every window of it -- seconds of work, not milliseconds. Once made it
      is kept, so the second ask is a file read.
    */
    AsyncFunction("chartForAsync") { trackId: String ->
      expo.modules.jukeboxaudio.game.ChartStore.chart(context, trackId)
        ?.let { expo.modules.jukeboxaudio.game.ChartStore.asMap(it) }
    }.runOnQueue(io)

    /*
      Everything a run will want, found before the run rather than inside it.

      Opening an audio track talks to the mixer and finding the vibrator talks
      to the system server; both are trips out of this process, both are free
      afterwards, and paid at the first key they are a hitch a second or two
      into a song. Called when the screen appears, which is while somebody is
      still reading the setup page.
    */
    Function("prepareGame") {
      expo.modules.jukeboxaudio.game.Tap.ready()
      warmUp(context)
    }

    /*
      A run is on, or it is not.

      Nothing is done to the record either way. Three goes at answering a key
      with sound taught the same lesson three times -- a piano chord was in the
      wrong key, drums were a second drummer, and turning the song up and down
      was heard as the app being broken rather than as the game responding. The
      record is left alone; this only opens and closes the tap's own track.
    */
    /*
      The record played as it is while a run is on, and as the listener chose
      it again when the run is over: see [PlainPlay].
    */
    Function("plainPlay") { on: Boolean ->
      PlainPlay.set(on)
    }

    Function("gameAudio") { on: Boolean ->
      if (on) {
        expo.modules.jukeboxaudio.game.Tap.ready()
        warmUp(context)
      } else {
        expo.modules.jukeboxaudio.game.Tap.close()
      }
    }

    /**
     * Something happened on the board: a key struck, nothing struck, or a key
     * let past.
     *
     * Three knocks rather than one, because those are three different facts and
     * a player should not have to read the screen to tell them apart. None of
     * them is a note -- see [expo.modules.jukeboxaudio.game.Tap].
     */
    Function("knocked") { kind: String ->
      expo.modules.jukeboxaudio.game.Tap.play(expo.modules.jukeboxaudio.game.Tap.of(kind))
    }

    /**
     * A key is being held down, or no longer is.
     *
     * The one board sound that lasts, so it is switched rather than played:
     * on when the first finger settles on a hold, off when the last one leaves.
     */
    Function("held") { on: Boolean ->
      expo.modules.jukeboxaudio.game.Tap.hold(on)
    }

    AsyncFunction("getAudioEffectsAsync") {
      expo.modules.jukeboxaudio.effects.Effects.load(context)
      expo.modules.jukeboxaudio.effects.Effects.asMap(
        expo.modules.jukeboxaudio.effects.Effects.settings()
      )
    }.runOnQueue(io)

    /*
      Stored as well as applied, and stored first: a widget press after the app
      has been killed brings the service up with no JavaScript anywhere, and it
      reads these off the disk. The running players need telling nothing — the
      processors read the settings on the next buffer.
    */
    AsyncFunction("setAudioEffectsAsync") { settings: Map<String, Any?> ->
      val wanted = expo.modules.jukeboxaudio.effects.Effects.fromMap(settings)
      expo.modules.jukeboxaudio.effects.Effects.apply(context, wanted)
      expo.modules.jukeboxaudio.effects.Effects.asMap(wanted)
    }.runOnQueue(io)

    AsyncFunction("coverColoursAsync") { path: String ->
      CoverColour.of(path)
    }.runOnQueue(io)

    /*
      The same reading with the colour it was made from beside it. A function
      of its own rather than a longer answer from the one above: that one
      answers a bare list, and everything drawing a gradient from it wants
      exactly that list and nothing changed about it.
    */
    AsyncFunction("coverReadingAsync") { path: String ->
      CoverColour.read(path)?.let { reading ->
        mapOf(
          "stops" to reading.stops,
          "main" to reading.main,
          // The colour it shows most of, for the player's motions: see [CoverHues.dominant].
          "dominant" to reading.dominant,
          // Each family of colour as [hue in degrees, chroma, share]: see [CoverHues].
          "hues" to reading.hues.map { listOf(it.hue, it.chroma, it.weight) }
        )
      }
    }.runOnQueue(io)

    /*
      Not a promise: the colours are resources the system already holds, and
      answering at once is what lets the theme be right on the first frame.
      Any failure is an answer of none, since a phone whose maker has done
      something of its own with these is a phone without the theme, not one
      on which the app should fall over as it opens.
    */
    Function("systemPalette") {
      runCatching { SystemPalette.of(context) }.getOrNull()
    }

    AsyncFunction("saveImageAsync") { path: String ->
      ImageExport.save(context, java.io.File(Uri.parse(path).path ?: path)).toString()
    }.runOnQueue(io)

    /*
      Shared from the gallery copy rather than from the app's own file. Handing
      out a private file needs a provider of our own, and a picture shared to a
      chat and nowhere else is one that cannot be found again afterwards.
    */
    AsyncFunction("shareImageAsync") { path: String ->
      ImageExport.share(context, java.io.File(Uri.parse(path).path ?: path))
    }.runOnQueue(io)

    /**
     * Offers sound files to whichever app the user picks, under the system's
     * chooser headed [title]. False when none of them is a file this app can
     * lend; see [TrackShare].
     */
    AsyncFunction("shareTracksAsync") { uris: List<String>, title: String, asFile: Boolean? ->
      TrackShare.share(context, uris, title, asFile == true)
    }.runOnQueue(io)

    /**
     * Asks for a picture and keeps a copy of it.
     *
     * Answers with where the copy landed, or null if the user backed out. The
     * copy is the point: a picked uri's read grant dies with the task, and the
     * file behind it belongs to the user to move or delete, so a list wearing
     * one would lose its cover without anything having gone wrong.
     */
    AsyncFunction("pickImageAsync") Coroutine { ->
      val launcher = imagePicker ?: return@Coroutine null
      val picked = withContext(Dispatchers.Main) { launcher.launch(ImagePicker.Input()) }
        ?: return@Coroutine null
      // Anything thrown in here reaches the caller as a rejected promise,
      // which is the point: a picture that will not load has to say so.
      withContext(Dispatchers.IO) { ImagePicker.adopt(context, picked) }
    }

    // How round the covers are in the app, for the widget's cover: see [JukeboxWidget.setCoverScale].
    AsyncFunction("setWidgetCoverScaleAsync") { scale: Double ->
      expo.modules.jukeboxaudio.widget.JukeboxWidget.setCoverScale(context, scale.toFloat())
    }.runOnQueue(io)

    /**
     * Puts the copy of the library the car reads into place.
     *
     * A rename and nothing more, which is the point of it: the service on the
     * other side either finds the old copy or the new one, never half of one.
     */
    AsyncFunction("publishCarCopyAsync") {
      val adopted = expo.modules.jukeboxaudio.auto.LibraryDatabase.adopt(context)
      // The shuffle tile says what the app's shuffle button plays, which the copy has just told it.
      runCatching { expo.modules.jukeboxaudio.widget.JukeboxShortcutWidget.refresh(context) }
      adopted
    }.runOnQueue(io)

    // ---- backup ----

    /**
     * Saves a backup wherever the user says, and answers whether it was saved.
     *
     * [document] is the backup itself, already written out; [pictures] are the
     * names of the covers it refers to, which are looked for in the app's own
     * artwork folder and nowhere else. False means the user backed out of
     * choosing a place, which is not a failure and is not reported as one.
     */
    AsyncFunction("exportBackupAsync") Coroutine { name: String, document: String, pictures: List<String> ->
      val launcher = backupSave ?: return@Coroutine false
      val target = withContext(Dispatchers.Main) { launcher.launch(BackupSave.Input(name)) }
        ?: return@Coroutine false
      withContext(Dispatchers.IO) {
        val uri = android.net.Uri.parse(target)
        val files = backupPictures(pictures)
        try {
          val out = context.contentResolver.openOutputStream(uri, "w")
            ?: throw Told(R.string.jukebox_file_not_writable)
          out.use { BackupArchive.write(it, document, files) }
        } catch (trouble: Exception) {
          // A file with half a backup in it is worse than no file: it looks
          // like one, and would be found later by somebody who needed it.
          runCatching { android.provider.DocumentsContract.deleteDocument(context.contentResolver, uri) }
          throw trouble
        }
      }
      true
    }

    /**
     * Lets the user choose the folder automatic backups go into and keeps the
     * grant to it; answers its address and name, or null if they backed out.
     * The grant to [previous], a folder chosen before, is let go of.
     */
    AsyncFunction("pickBackupFolderAsync") Coroutine { previous: String? ->
      val launcher = backupFolderPick ?: return@Coroutine null
      val picked = withContext(Dispatchers.Main) { launcher.launch(BackupFolderPick.Input()) }
        ?: return@Coroutine null
      withContext(Dispatchers.IO) {
        val tree = Uri.parse(picked)
        BackupFolder.keep(context, tree, previous?.let(Uri::parse))
        mapOf("uri" to picked, "name" to BackupFolder.name(context, tree))
      }
    }

    /** The name of the folder at [tree], or null where the app may no longer write there or it is gone. */
    AsyncFunction("backupFolderNameAsync") Coroutine { tree: String ->
      withContext(Dispatchers.IO) { BackupFolder.name(context, Uri.parse(tree)) }
    }

    /**
     * Writes a backup into the folder at [tree] with no picker, as [name] or the
     * next free name after it, and deletes the oldest backups there beyond
     * [keep]. Answers the name it was written under.
     */
    AsyncFunction("writeBackupToFolderAsync") Coroutine { tree: String, name: String, document: String, pictures: List<String>, keep: Int ->
      withContext(Dispatchers.IO) {
        BackupFolder.write(context, Uri.parse(tree), name, document, backupPictures(pictures), keep)
      }
    }

    /**
     * Lets the user choose a backup and answers what is in it, or null if they
     * backed out.
     *
     * The pictures are unpacked to one side and not yet put anywhere they
     * would be used. Opening a backup is looking at it; nothing on the phone
     * changes until the import is confirmed, and [adoptBackupArtworkAsync] is
     * what moves them then.
     */
    AsyncFunction("openBackupAsync") Coroutine { ->
      val launcher = backupOpen ?: return@Coroutine null
      val picked = withContext(Dispatchers.Main) { launcher.launch(BackupOpen.Input()) }
        ?: return@Coroutine null
      withContext(Dispatchers.IO) {
        val staging = java.io.File(context.cacheDir, BACKUP_STAGING)
        staging.deleteRecursively()
        staging.mkdirs()
        val input = context.contentResolver.openInputStream(android.net.Uri.parse(picked))
          ?: throw Told(R.string.jukebox_file_not_opened)
        val document = input.use { BackupArchive.read(it, staging) }
        val home = java.io.File(context.filesDir, "album-artwork")
        mapOf(
          "json" to document,
          // With the slash, so a file name can simply be put on the end.
          "artworkHome" to android.net.Uri.fromFile(home).toString().trimEnd('/') + "/"
        )
      }
    }

    /**
     * Moves the named pictures from the backup just opened into the artwork
     * folder. One that is already there is left alone: covers are named after
     * their contents, so the same name is the same picture.
     */
    AsyncFunction("adoptBackupArtworkAsync") { names: List<String> ->
      val staging = java.io.File(context.cacheDir, BACKUP_STAGING)
      val home = java.io.File(context.filesDir, "album-artwork").apply { mkdirs() }
      for (name in names) {
        if (!BackupArchive.safeName(name)) continue
        val from = java.io.File(staging, name)
        val to = java.io.File(home, name)
        if (!from.isFile || (to.isFile && to.length() > 0)) continue
        val temporary = java.io.File.createTempFile("restored-", ".tmp", home)
        try {
          from.copyTo(temporary, overwrite = true)
          temporary.renameTo(to)
        } finally {
          temporary.delete()
        }
      }
      staging.deleteRecursively()
    }.runOnQueue(io)

    /**
     * Starts the app again from nothing.
     *
     * After an import everything the app holds in memory is about the data
     * that was there before: the queue, the lists on screen, what the player
     * thinks the settings are. Each of those could be told to read itself
     * again, and the first one forgotten would show the old data until it was
     * next opened. Starting again cannot forget one.
     */
    AsyncFunction("restartAsync") {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launch != null) {
        context.startActivity(android.content.Intent.makeRestartActivityTask(launch.component))
        Runtime.getRuntime().exit(0)
      }
    }

    /**
     * The click of a detent, for something that snaps.
     *
     * The platform's own tick rather than a duration: it is what every other
     * list that clicks under a finger uses, so it feels like the phone rather
     * than like this app buzzing. Falls back to the shortest buzz that can be
     * asked for where the effect is not available.
     */
    Function("tick") { buzz(context, android.os.VibrationEffect.EFFECT_TICK) }

    /**
     * The same thing with weight behind it, for a key going down.
     *
     * A detent's tick is right for a list snapping past under a thumb and far
     * too polite for a game: it is meant not to be noticed, and here the touch
     * is the only thing that answers immediately. The platform's heavy click is
     * the strongest effect it will name, so this is as much as can be asked for
     * without describing a buzz in milliseconds and having it feel like a
     * different phone on every handset.
     */
    Function("thump") { buzz(context, android.os.VibrationEffect.EFFECT_HEAVY_CLICK) }

    /**
     * One of the app's touch feels, at [strength] from nought to one: see
     * [Feel] for the kinds, and `src/lib/ui/haptics.ts` for which press gets
     * which. Nothing where the phone's own touch feedback is switched off.
     */
    /*
      Up to twice the recommended, as the setting goes (`ui/hapticsPlan.ts`):
      held to one here, every strength past it was felt as one, and the steps
      past it to heavier feels never came (28 Nov, Kayra: "between 100 and
      300 hardly any difference").
    */
    Function("feel") { kind: String, strength: Double ->
      feel(context, kind, strength.toFloat().coerceIn(0.05f, STRONGEST))
    }

    /**
     * Puts [text] on the clipboard, for the report screen's Copy.
     *
     * Here rather than a library for it: this is the one thing the app ever
     * copies, it is three lines, and React Native's own clipboard is on its
     * way out of the framework. Only ever written, never read — nothing in
     * the app looks at what somebody else put there. From Android 13 the
     * phone says "Copied" by itself.
     */
    // A picture of part of the screen as it is, for a screen to stand still as while a page is over it: see Snapshot.
    AsyncFunction("snapshotAsync") Coroutine { x: Double, y: Double, width: Double, height: Double ->
      Snapshot.take(context, appContext.currentActivity, x, y, width, height)
    }

    /*
      Holds the screen upright, or lets it turn with the phone again, for a
      screen that is only made to be upright: the game, whose board is laid
      out for a tall screen and is not drawn again for a wide one. On the
      thread that draws, which is the only one the window may be told on.
    */
    Function("holdUpright") { upright: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        activity.requestedOrientation =
          if (upright) android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
          else android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
      }
    }

    Function("copyText") { text: String ->
      val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
      clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Jukebox", text))
    }

    AsyncFunction("getEmbeddedArtworkAsync") { trackId: String ->
      expo.modules.jukeboxaudio.downloads.DownloadStore.artwork(context, trackId)
        ?: MediaStoreLibrary.embeddedArtwork(context, trackId)
    }.runOnQueue(io)

    // The small copies of the covers: see Thumbs.
    AsyncFunction("thumbsMadeAsync") { ->
      Thumbs.list(context)
    }.runOnQueue(io)

    AsyncFunction("thumbAsync") { source: String, name: String ->
      Thumbs.make(context, source, name)
    }.runOnQueue(thumbing)

    // The paper sleeves that stand in for covers there are none of: see StandIn.
    AsyncFunction("standInsMadeAsync") { ->
      StandIn.list(context)
    }.runOnQueue(io)

    AsyncFunction("standInAsync") { album: String?, albumArtist: String?, title: String?, artist: String?, genre: String? ->
      StandIn.make(context, album, albumArtist, title, artist, genre)
    }.runOnQueue(thumbing)

    AsyncFunction("downloadArtworkAsync") { url: String ->
      AlbumArtwork.download(context, url)
    }.runOnQueue(io)

    // Which files carry a picture of their own: see MediaStoreLibrary.embeddedPictures.
    AsyncFunction("embeddedPicturesAsync") { trackIds: List<String>, open: Boolean ->
      MediaStoreLibrary.embeddedPictures(context, trackIds, open)
    }.runOnQueue(io)

    // A file's own picture kept as one of the app's covers: see AlbumArtwork.keep.
    AsyncFunction("keepArtworkAsync") { source: String ->
      AlbumArtwork.keep(context, source)
    }.runOnQueue(io)

    AsyncFunction("queryFoldersAsync") { rootFolder: String ->
      MediaStoreLibrary.queryFolders(context, rootFolder)
    }.runOnQueue(io)

    // ---- playback ----
    // Left on Expo's own queue: these are all a handful of instructions before
    // PlayerController hops to the main looper, which Media3 requires; callers
    // do not have to care which thread they are on.

    AsyncFunction("setQueueAsync") { tracks: List<Map<String, Any?>>, startIndex: Int, autoPlay: Boolean ->
      player?.setQueue(tracks, startIndex, autoPlay)
    }

    // The same, [startMs] into the song it starts at: a song taken over from another device, from where it was (sync).
    AsyncFunction("setQueueAtAsync") { tracks: List<Map<String, Any?>>, startIndex: Int, autoPlay: Boolean, startMs: Double ->
      player?.setQueue(tracks, startIndex, autoPlay, startMs.toLong())
    }

    AsyncFunction("playAsync") {
      player?.play()
    }

    AsyncFunction("pauseAsync") {
      player?.withPlayer { it.pause() }
    }

    AsyncFunction("nextAsync") {
      player?.next()
    }

    AsyncFunction("previousAsync") {
      player?.previous()
    }

    AsyncFunction("skipToIndexAsync") { index: Int ->
      player?.skipToIndex(index)
    }

    /** Where each tape was left, by the track's id: see [TapeKeeper]. */
    AsyncFunction("getTapePlacesAsync") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyMap<String, Any?>()
      TapeStore.all(context).mapValues { (_, place) ->
        mapOf(
          "positionSec" to place.positionMs / 1000.0,
          "durationSec" to place.durationMs / 1000.0,
          "at" to place.at.toDouble(),
          "finished" to place.finished
        )
      }
    }

    /** A tape's chapters, where it was fetched with some: see [expo.modules.jukeboxaudio.downloads.TapeChapters]. */
    AsyncFunction("getTapeChaptersAsync") { trackId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any>>()
      expo.modules.jukeboxaudio.downloads.TapeChapters.get(context, trackId)
    }

    /**
     * The chapters of a tape fetched from YouTube before chapters were kept,
     * looked up once by its video and kept, found or not. Answers with them.
     */
    AsyncFunction("lookUpTapeChaptersAsync") Coroutine { trackId: String, videoId: String ->
      val context = appContext.reactContext ?: return@Coroutine emptyList<Map<String, Any>>()
      withContext(Dispatchers.IO) {
        if (!expo.modules.jukeboxaudio.downloads.TapeChapters.known(context, trackId)) {
          val found = runCatching { expo.modules.jukeboxaudio.downloads.YouTubeEngine.chapters(context, videoId) }.getOrNull()
          // Not found for want of a connection is asked again another time; found to be none is not.
          if (found != null) expo.modules.jukeboxaudio.downloads.TapeChapters.put(context, trackId, found)
        }
        expo.modules.jukeboxaudio.downloads.TapeChapters.get(context, trackId)
      }
    }

    /**
     * The chapters written into a tape's file, for one that has none kept
     * (a podcast's episode, fetched before chapters were kept or with none
     * in its feed): read once and kept, found or not. Answers with them.
     */
    AsyncFunction("readEmbeddedChaptersAsync") Coroutine { trackId: String, uri: String ->
      val context = appContext.reactContext ?: return@Coroutine emptyList<Map<String, Any>>()
      withContext(Dispatchers.IO) {
        // Not read — a file slow to open, one being written — is asked again another time, though not twice while the app
        // runs: each try may take ten seconds. Read and found to have none is not asked again at all.
        if (!expo.modules.jukeboxaudio.downloads.TapeChapters.known(context, trackId) && unreadChapters.add(trackId)) {
          runCatching { expo.modules.jukeboxaudio.downloads.TapeChapters.embedded(context, android.net.Uri.parse(uri)) }
            .onSuccess {
              expo.modules.jukeboxaudio.downloads.TapeChapters.put(context, trackId, it ?: org.json.JSONArray())
              unreadChapters.remove(trackId)
            }
        }
        expo.modules.jukeboxaudio.downloads.TapeChapters.get(context, trackId)
      }
    }

    /** Whether a tape has a transcript kept, to follow without asking anything. */
    Function("tapeTranscriptKept") { trackId: String ->
      val context = appContext.reactContext ?: return@Function false
      expo.modules.jukeboxaudio.downloads.TapeTranscripts.kept(context, trackId)
    }

    /**
     * What is said in a tape fetched from YouTube, as its captions have it:
     * looked up once by its video and kept, found or not. Answers with its
     * lines, `[{startSec, text}]`, empty for a video with none.
     */
    AsyncFunction("lookUpTapeTranscriptAsync") Coroutine { trackId: String, videoId: String ->
      val context = appContext.reactContext ?: return@Coroutine emptyList<Map<String, Any>>()
      withContext(Dispatchers.IO) {
        // A podcast's, kept as it was fetched, has no video to ask: there is nothing more to find for one without.
        val lines = expo.modules.jukeboxaudio.downloads.TapeTranscripts.get(context, trackId)
          ?: if (videoId.isBlank()) org.json.JSONArray()
          else expo.modules.jukeboxaudio.downloads.YouTubeEngine.transcript(context, videoId).also {
            expo.modules.jukeboxaudio.downloads.TapeTranscripts.put(context, trackId, it)
          }
        (0 until lines.length()).mapNotNull { at ->
          val line = lines.optJSONObject(at) ?: return@mapNotNull null
          mapOf("startSec" to line.optLong("s") / 1000.0, "text" to line.optString("t"))
        }
      }
    }

    /** Where tapes were left, from a backup, by this phone's ids: see [TapeStore.bring]. */
    AsyncFunction("bringTapePlacesAsync") { places: Map<String, Map<String, Any?>>, replace: Boolean ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      val read = places.mapNotNull { (id, place) ->
        val position = (place["positionSec"] as? Number)?.toDouble() ?: return@mapNotNull null
        val duration = (place["durationSec"] as? Number)?.toDouble() ?: return@mapNotNull null
        val at = (place["at"] as? Number)?.toLong() ?: return@mapNotNull null
        id to TapePlace((position * 1000).toLong(), (duration * 1000).toLong(), at, place["finished"] == true)
      }.toMap()
      TapeStore.bring(context, read, replace)
      null
    }

    /** Each tape's place taken to its file's new id, where the new one has none of its own. */
    AsyncFunction("moveTapePlacesAsync") { moves: Map<String, String> ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      for ((from, to) in moves) {
        expo.modules.jukeboxaudio.downloads.TapeChapters.move(context, from, to)
        expo.modules.jukeboxaudio.downloads.TapeTranscripts.move(context, from, to)
        val place = TapeStore.get(context, from) ?: continue
        if (TapeStore.get(context, to) == null) TapeStore.put(context, to, place)
        TapeStore.put(context, from, null)
      }
      null
    }

    /** A tape marked as heard to the end, or as not begun: its place set to either, by hand. */
    AsyncFunction("markTapeAsync") { trackId: String, finished: Boolean, durationSec: Double ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      val duration = (durationSec * 1000).toLong().coerceAtLeast(0)
      TapeStore.put(context, trackId, if (finished) TapePlace(duration, duration, System.currentTimeMillis(), true) else null)
      // The one playing, too: its keeper would otherwise write where it is back over the mark.
      TapeKeeper.live?.marked(trackId, finished)
      null
    }

    /** Whether a tape goes back a little on being played again after a while: see [Tapes.smartRewind]. */
    Function("getTapeSmartRewind") {
      val context = appContext.reactContext ?: return@Function true
      Tapes.smartRewind(context)
    }

    /** How far a press of previous or next moves a tape from outside the app: see [Tapes.jump]. */
    Function("setTapeJumps") { backSec: Int, forwardSec: Int ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setJumps(context, backSec, forwardSec)
      null
    }

    /** The jumps of the books and shows given their own, by their keys: see [Tapes.jumpsFor]. */
    Function("setTapeJumpsByKey") { json: String ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setJumpsByKey(context, json)
      null
    }

    /** Each tape's speed, by its key, and the music's if the app had put it aside: see [Tapes.applySpeed]. */
    Function("setTapeSpeeds") { json: String, musicSpeed: Double? ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setSpeeds(context, json)
      if (musicSpeed != null && musicSpeed > 0) Tapes.keepMusicSpeed(context, musicSpeed.toFloat())
      null
    }

    /** One of a tape's switches — `skipSilence`, `voiceClarity`, `skipSponsors` — and what it is set to. */
    Function("getTapeFlag") { name: String, otherwise: Boolean ->
      val context = appContext.reactContext ?: return@Function otherwise
      Tapes.flag(context, name, otherwise)
    }

    Function("setTapeFlag") { name: String, on: Boolean ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setFlag(context, name, on)
      TapeKeeper.live?.relisten()
      null
    }

    /** A tape's parts to pass over, `[[fromMs, toMs], …]`: see [Tapes.setSkips]. */
    Function("setTapeSkips") { trackId: String, json: String ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setSkips(context, trackId, json)
      TapeKeeper.live?.reskip()
      null
    }

    /** A tape's parts passed over, `[[fromSec, toSec], …]`, or null where they have not been looked for. */
    Function("getTapeSkips") { trackId: String ->
      val context = appContext.reactContext ?: return@Function null
      if (!Tapes.skipsKnown(context, trackId)) return@Function null
      Tapes.skipsOf(context, trackId).map { listOf(it.first / 1000.0, it.last / 1000.0) }
    }

    /** [videoId]'s parts to pass over looked up and kept for [trackId], and handed to the player: see [Tapes.lookUpSkips]. */
    AsyncFunction("lookUpTapeSkipsAsync") Coroutine { trackId: String, videoId: String ->
      val context = appContext.reactContext ?: return@Coroutine 0
      val found = withContext(Dispatchers.IO) { Tapes.lookUpSkips(context, trackId, videoId) }
      TapeKeeper.live?.reskip()
      found.size
    }

    Function("tapeSkipsKnown") { trackId: String ->
      val context = appContext.reactContext ?: return@Function true
      Tapes.skipsKnown(context, trackId)
    }

    Function("setTapeSmartRewind") { on: Boolean ->
      val context = appContext.reactContext ?: return@Function null
      Tapes.setSmartRewind(context, on)
      null
    }

    AsyncFunction("seekToAsync") { seconds: Double ->
      player?.withPlayer { it.seekTo((seconds * 1000).toLong()) }
    }

    AsyncFunction("setShuffleAsync") { enabled: Boolean ->
      player?.withPlayer { it.shuffleModeEnabled = enabled }
    }

    AsyncFunction("insertIntoQueueAsync") { track: Map<String, Any?>, index: Int ->
      player?.insert(track, index)
    }

    AsyncFunction("moveInQueueAsync") { from: Int, to: Int ->
      player?.move(from, to)
    }

    AsyncFunction("removeFromQueueAsync") { index: Int ->
      player?.removeAt(index)
    }

    AsyncFunction("setPlaybackParamsAsync") { speed: Double, pitch: Double ->
      player?.setPlaybackParams(speed, pitch)
    }

    // ---- equalizer ----

    /**
     * Everything the equalizer screen draws itself from: the switch, the
     * app's own bands, preamp and kept curves, and the three tone controls
     * that are the phone's. One call, because they are one document on disk
     * and one screen.
     */
    AsyncFunction("getEqualizerAsync") {
      AudioEffects.describe(context)
    }

    /**
     * Stores the whole setting and applies it.
     *
     * Whole rather than by field: the settings are one document on disk, and a
     * per-field write would have to read, change and write it back for every
     * step of a drag. Sending all of it costs a few dozen numbers and makes
     * each call independent of the last.
     *
     * `parametric` may be left out, and the bands are then left alone: that
     * is what a backup from before this equalizer sends. Whatever does arrive
     * is held inside its limits here, not trusted to have been.
     *
     * On the queue Expo hands out and not the pool the downloads use, small
     * as the wait would be: that queue is one thread, so the steps of a drag
     * are stored in the order the finger made them.
     *
     * Answers with the state that resulted.
     */
    /** The same in force and not stored, for each step of a drag: see [AudioEffects.preview]. */
    AsyncFunction("previewEqualizerAsync") { settings: Map<String, Any?> ->
      AudioEffects.preview(
        EffectsStore.Settings(
          enabled = settings["enabled"] as? Boolean ?: false,
          bass = (settings["bass"] as? Number)?.toInt() ?: 0,
          virtualizer = (settings["virtualizer"] as? Number)?.toInt() ?: 0,
          loudness = (settings["loudness"] as? Number)?.toInt() ?: 0
        ),
        (settings["parametric"] as? Map<*, *>)?.let(ParametricSettings::fromMap)
      )
    }

    AsyncFunction("setEqualizerAsync") { settings: Map<String, Any?> ->
      AudioEffects.update(
        context,
        EffectsStore.Settings(
          enabled = settings["enabled"] as? Boolean ?: false,
          bass = (settings["bass"] as? Number)?.toInt() ?: 0,
          virtualizer = (settings["virtualizer"] as? Number)?.toInt() ?: 0,
          loudness = (settings["loudness"] as? Number)?.toInt() ?: 0
        ),
        (settings["parametric"] as? Map<*, *>)?.let(ParametricSettings::fromMap)
      )
    }

    /**
     * Lets the user choose a text file and answers what is in it and what it
     * is called, or null if they backed out.
     *
     * For importing a headphone correction somebody has saved. The picker is
     * the one a backup is opened with; nothing is kept of the file.
     */
    AsyncFunction("pickTextFileAsync") Coroutine { ->
      val launcher = backupOpen ?: return@Coroutine null
      val picked = withContext(Dispatchers.Main) { launcher.launch(BackupOpen.Input()) }
        ?: return@Coroutine null
      withContext(Dispatchers.IO) { TextDocument.read(context, Uri.parse(picked)) }
    }

    /**
     * Lets the user choose the files another app exported a listening
     * history in, as many as they like; answers each one's address and name,
     * or none if they backed out. See [HistoryFiles].
     */
    AsyncFunction("pickHistoryFilesAsync") Coroutine { ->
      val launcher = historyOpen ?: return@Coroutine emptyList<Map<String, Any?>>()
      val picked = withContext(Dispatchers.Main) { launcher.launch(HistoryFilesOpen.Input()) }
      withContext(Dispatchers.IO) { HistoryFiles.describe(context, picked) }
    }

    /** The parts of a picked file worth reading: the file itself, or the histories in a zip. */
    AsyncFunction("historyPartsAsync") Coroutine { uri: String ->
      withContext(Dispatchers.IO) { HistoryFiles.parts(context, uri) }
    }

    /** One part's text, or null when it is too large to be read. */
    AsyncFunction("readHistoryPartAsync") Coroutine { uri: String, part: String ->
      withContext(Dispatchers.IO) { HistoryFiles.read(context, uri, part) }
    }

    // ---- transitions ----

    AsyncFunction("getTransitionsAsync") {
      TransitionStore.toMap(TransitionStore.read(context))
    }

    /**
     * Stores the transition settings and puts them into effect.
     *
     * Stored first and separately from the player, because they have to hold
     * for a service that has not started yet: a widget press after the app is
     * gone brings playback up with no JavaScript in the process, and it reads
     * these off the disk.
     */
    AsyncFunction("setTransitionsAsync") { values: Map<String, Any?> ->
      val settings = TransitionStore.fromMap(values)
      TransitionStore.write(context, settings)
      Crossfades.apply(settings)
      TransitionStore.toMap(settings)
    }

    // ---- loudness ----

    AsyncFunction("getLoudnessAsync") {
      Loudness.toMap(Loudness.read(context))
    }

    /**
     * Stores whether tracks are evened out and tells the running service.
     *
     * Stored first, as the transitions are and for the reason they are: the
     * service that plays the next song may be one that has not started yet.
     * The gains themselves are no business of this module's -- the service
     * finds them, from the files, without being asked.
     */
    AsyncFunction("setLoudnessAsync") { values: Map<String, Any?> ->
      val settings = Loudness.fromMap(values)
      Loudness.write(context, settings)
      Loudness.changed()
      Loudness.toMap(settings)
    }

    // ---- language ----

    /**
     * Says which language the app is in, as a BCP-47 tag.
     *
     * JavaScript calls this as it starts and again whenever the choice is
     * changed. It is written down on this side because most of what speaks
     * from here does so when JavaScript is not running: the widget, a car, a
     * notification for a service the system started. Not a promise, because
     * the caller has nothing to wait for; whatever is showing words redraws
     * itself (see [Localised.watch]), and the widget is redrawn from here
     * since it has no life of its own in which to listen.
     */
    Function("setAppLanguage") { tag: String ->
      if (Localised.set(context, tag)) JukeboxWidget.redrawSoon(context)
    }

    // ---- sleep timer ----

    /**
     * Sets a sleep timer, in place of any there was, and answers with it.
     *
     * Kept by the playback service and not here: it has to fire with the app
     * swiped away, when this module no longer exists. So this only passes the
     * request along, and an answer of `off` to a request that was not for
     * `off` means there was no service to keep it or nothing to time.
     */
    AsyncFunction("setSleepTimerAsync") { request: Map<String, Any?>, promise: Promise ->
      SleepTimers.set(request) { promise.resolve(it) }
    }

    AsyncFunction("cancelSleepTimerAsync") { promise: Promise ->
      SleepTimers.cancel { promise.resolve(it) }
    }

    AsyncFunction("getSleepTimerAsync") { promise: Promise ->
      SleepTimers.read { promise.resolve(it) }
    }

    /** Whether a shake in a sleep timer's last minutes adds ten more: see [ShakeToExtend]. */
    Function("getShakeToExtend") {
      val context = appContext.reactContext ?: return@Function true
      ShakeToExtend.enabled(context)
    }

    Function("setShakeToExtend") { on: Boolean ->
      val context = appContext.reactContext ?: return@Function null
      ShakeToExtend.setEnabled(context, on)
      SleepTimers.reshake()
      null
    }

    AsyncFunction("setRepeatModeAsync") { mode: String ->
      player?.setRepeatMode(mode)
    }

    AsyncFunction("getStatusAsync") { promise: Promise ->
      val controller = player
      if (controller == null) promise.resolve(mapOf("connected" to false))
      else controller.status { promise.resolve(it) }
    }

    /**
     * Erases tracks from the device, once the user has agreed to it.
     *
     * Answers with whether they did. A refusal is an ordinary outcome and not
     * an error: the caller has to leave the library alone either way until it
     * knows which happened.
     */
    AsyncFunction("deleteTracksAsync") Coroutine { ids: List<String> ->
      val launcher = remover
        ?: throw Told(R.string.jukebox_delete_needs_11)
      if (ids.isEmpty()) return@Coroutine false
      // Launching raises a system dialog, which is a main-thread affair.
      withContext(Dispatchers.Main) {
        launcher.launch(DeleteRequest.Input(ArrayList(ids)))
      }
    }

    /**
     * Erases tracks this app put on the phone itself, without asking: the
     * media store lets an app take away what it made. Answers with the ids
     * erased; one that is not the app's to take, or is gone already, is
     * passed over and left out of the answer.
     */
    AsyncFunction("deleteOwnTracksAsync") Coroutine { ids: List<String> ->
      withContext(Dispatchers.IO) {
        ids.filter { id ->
          val uri = android.content.ContentUris.withAppendedId(android.provider.MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id.toLongOrNull() ?: return@filter false)
          runCatching { context.contentResolver.delete(uri, null, null) == 1 }.getOrDefault(false)
        }
      }
    }

    /** Lets the user choose sound files on the phone; answers each one's address and name, or none if they backed out. */
    AsyncFunction("pickAudioFilesAsync") Coroutine { ->
      val launcher = audioOpen ?: return@Coroutine emptyList<Map<String, Any?>>()
      val picked = withContext(Dispatchers.Main) { launcher.launch(AudioFilesOpen.Input()) }
      withContext(Dispatchers.IO) {
        picked.map { address ->
          val uri = android.net.Uri.parse(address)
          val name = runCatching {
            context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
              if (it.moveToFirst()) it.getString(0) else null
            }
          }.getOrNull()
          mapOf("uri" to address, "name" to (name ?: uri.lastPathSegment ?: "tape"))
        }
      }
    }

    /**
     * The files chosen copied into [folder] of the library, a tape each, under
     * the names given: answers with how many were. One that cannot be read
     * is passed over and the rest copied.
     */
    AsyncFunction("copyTapeFilesAsync") Coroutine { uris: List<String>, names: List<String>, folder: String ->
      withContext(Dispatchers.IO) {
        uris.indices.count { at ->
          runCatching {
            LibraryImport.fromDocument(context, android.net.Uri.parse(uris[at]), folder, names.getOrElse(at) { "tape" })
          }.isSuccess
        }
      }
    }

    /** Asks where to save a file of text and writes it there. False when the user backed out. */
    AsyncFunction("saveTextFileAsync") Coroutine { name: String, type: String, text: String ->
      val launcher = textSave ?: return@Coroutine false
      val target = withContext(Dispatchers.Main) { launcher.launch(TextSave.Input(name, type)) }
        ?: return@Coroutine false
      withContext(Dispatchers.IO) {
        val out = context.contentResolver.openOutputStream(android.net.Uri.parse(target), "wt")
          ?: throw Told(R.string.jukebox_file_not_writable)
        out.use { it.write(text.toByteArray(Charsets.UTF_8)) }
      }
      true
    }

    AsyncFunction("shuffleQueueAsync") { order: List<String>?, promise: Promise ->
      val controller = player
      if (controller == null) promise.resolve(emptyList<Map<String, Any?>>())
      else controller.shuffleQueue(order) { promise.resolve(it) }
    }

    // The queue the app was last playing put back, paused, onto a player holding nothing: see PlaybackService.
    AsyncFunction("restoreSavedQueueAsync") { promise: Promise ->
      val controller = player
      if (controller == null) promise.resolve(false)
      else controller.restoreSaved { promise.resolve(it) }
    }

    AsyncFunction("getQueueAsync") { promise: Promise ->
      val controller = player
      if (controller == null) promise.resolve(emptyList<Map<String, Any?>>())
      else controller.queue { promise.resolve(it) }
    }

    /*
      The songs of the queue as it was last kept, which the player puts back
      when it is woken: for what deletes files with no player running -- a
      background task -- to leave alone what the widget or a headset would
      play next. Read off the main thread, as module calls are.
    */
    AsyncFunction("getSavedQueueIdsAsync") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<String>()
      QueueStore.load(context)?.items?.map { it.mediaId } ?: emptyList<String>()
    }

  }
}

/**
 * The motor, found once.
 *
 * Asking the system for a service is a lookup and the first one is a trip out
 * of the process. Done per buzz it was being paid on every key of a rhythm
 * game, on the thread that must answer the next touch.
 */
private var motor: android.os.Vibrator? = null
private var motorFound = false

/**
 * Somewhere other than the thread the game runs on to do the buzzing.
 *
 * `vibrate` is a call into another process. Micro­seconds when that process is
 * idle and not always idle, and a game asks for one on every key — so it is
 * handed over rather than waited for. Nothing reads the result and a buzz that
 * arrives a millisecond late is a buzz; a frame that arrives late is a stutter.
 */
private val buzzer by lazy {
  java.util.concurrent.Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "jukebox-haptics").apply { isDaemon = true }
  }
}

private fun vibrator(context: android.content.Context): android.os.Vibrator? {
  if (!motorFound) {
    motorFound = true
    motor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      context.getSystemService(android.os.VibratorManager::class.java)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(android.os.Vibrator::class.java)
    }?.takeIf { it.hasVibrator() }
  }
  return motor
}

/**
 * One of the platform's named effects, if this phone has a motor at all.
 *
 * Named rather than described in milliseconds, so that a tick feels like the
 * tick everything else on the device makes. A duration would feel like a
 * different phone on every handset, since what a given number of milliseconds
 * does depends entirely on the motor behind it.
 */
private fun buzz(context: android.content.Context, effect: Int) {
  if (!touchFeedbackOn(context)) return
  val found = vibrator(context) ?: return
  val shape = android.os.VibrationEffect.createPredefined(effect)
  buzzer.execute { runCatching { found.vibrate(shape) } }
}

/**
 * Whether the phone's own touch feedback is on. The phone's setting comes
 * first: somebody who has switched vibration on touch off for the whole phone
 * has said so for this app too. Read each time, from the settings the system
 * keeps cached in this process, so a change is heeded at once.
 */
private fun touchFeedbackOn(context: android.content.Context): Boolean =
  runCatching {
    android.provider.Settings.System.getInt(context.contentResolver, android.provider.Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0
  }.getOrDefault(true)

/**
 * The feels, by the name JavaScript asks for. Built from the motor's own
 * primitives where it has them, which can be made lighter or stronger; where
 * it has not, the platform's named effect nearest to each, at its own
 * strength.
 */
private object Feel {
  const val TICK = "tick"
  const val CLICK = "click"
  const val HEAVY = "heavy"
  const val DOUBLE = "double"
  const val CONFIRM = "confirm"
  const val REJECT = "reject"
  const val TOGGLE_ON = "toggleOn"
  const val TOGGLE_OFF = "toggleOff"
  const val HOLD = "hold"
  const val LIFT = "lift"
  const val STEP = "step"
}

private fun feel(context: android.content.Context, kind: String, strength: Float) {
  if (!touchFeedbackOn(context)) return
  val found = vibrator(context) ?: return
  val shape = composed(found, kind, strength) ?: predefined(kind) ?: return
  buzzer.execute {
    runCatching {
      if (Build.VERSION.SDK_INT >= 33) {
        found.vibrate(shape, android.os.VibrationAttributes.createForUsage(android.os.VibrationAttributes.USAGE_TOUCH))
      } else {
        found.vibrate(shape)
      }
    }
  }
}

/**
 * The strength chosen is 1 at the recommended, and goes on past it to twice
 * that ([STRONGEST], `ui/hapticsPlan.ts`): up to [HEAVIER], each primitive
 * brought up towards its fullest; past it, each the next heavier one as
 * well, a click a thud, the heaviest at its fullest at twice. None goes past
 * that: the motor driven plainly at full amplitude, which it did up to three
 * times until 2 Dec, was harder but a buzz and not a press, and was felt as
 * the softer (Kayra: "from 155 to 200 Play is pressed, above it only shakes").
 */
private const val HEAVIER = 1.5f
private const val STRONGEST = 2f

/** [kind] from primitives, where the motor has every one it takes; null where it has not, or before Android 11. */
private fun composed(motor: android.os.Vibrator, kind: String, strength: Float): android.os.VibrationEffect? {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
  val heavier = strength > HEAVIER
  // The two that came a version later, and what stands in for them before it.
  val realThud = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) android.os.VibrationEffect.Composition.PRIMITIVE_THUD else android.os.VibrationEffect.Composition.PRIMITIVE_CLICK
  val realLowTick = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) android.os.VibrationEffect.Composition.PRIMITIVE_LOW_TICK else android.os.VibrationEffect.Composition.PRIMITIVE_TICK
  // Past [HEAVIER], each one the next heavier: a tick a click, a click a thud.
  val tick = if (heavier) android.os.VibrationEffect.Composition.PRIMITIVE_CLICK else android.os.VibrationEffect.Composition.PRIMITIVE_TICK
  val click = if (heavier) realThud else android.os.VibrationEffect.Composition.PRIMITIVE_CLICK
  val rise = if (heavier) android.os.VibrationEffect.Composition.PRIMITIVE_CLICK else android.os.VibrationEffect.Composition.PRIMITIVE_QUICK_RISE
  val thud = realThud
  val lowTick = if (heavier) realThud else realLowTick
  // Each step: the primitive, how strong a share of [strength], and the pause before it in milliseconds.
  val steps: List<Triple<Int, Float, Int>> = when (kind) {
    Feel.TICK, Feel.STEP -> listOf(Triple(tick, 0.7f, 0))
    Feel.CLICK, Feel.HOLD -> listOf(Triple(click, 0.8f, 0))
    Feel.HEAVY -> listOf(Triple(thud, 1f, 0))
    Feel.DOUBLE -> listOf(Triple(click, 0.9f, 0), Triple(click, 0.9f, 70))
    Feel.CONFIRM -> listOf(Triple(tick, 0.6f, 0), Triple(click, 1f, 50))
    Feel.REJECT -> listOf(Triple(lowTick, 1f, 0), Triple(lowTick, 1f, 80))
    Feel.TOGGLE_ON -> listOf(Triple(click, 0.9f, 0))
    Feel.TOGGLE_OFF -> listOf(Triple(lowTick, 0.8f, 0))
    Feel.LIFT -> listOf(Triple(rise, 0.7f, 0), Triple(click, 0.8f, 0))
    else -> return null
  }
  val used = steps.map { it.first }.distinct().toIntArray()
  if (!motor.areAllPrimitivesSupported(*used)) return null
  val composition = android.os.VibrationEffect.startComposition()
  for ((primitive, share, delay) in steps) composition.addPrimitive(primitive, (share * strength).coerceIn(0f, 1f), delay)
  return runCatching { composition.compose() }.getOrNull()
}

/** The platform's named effect nearest [kind], for a motor without primitives. */
private fun predefined(kind: String): android.os.VibrationEffect? {
  val effect = when (kind) {
    Feel.TICK, Feel.STEP, Feel.TOGGLE_OFF -> android.os.VibrationEffect.EFFECT_TICK
    Feel.CLICK, Feel.HOLD, Feel.TOGGLE_ON, Feel.LIFT, Feel.CONFIRM -> android.os.VibrationEffect.EFFECT_CLICK
    Feel.HEAVY -> android.os.VibrationEffect.EFFECT_HEAVY_CLICK
    Feel.DOUBLE, Feel.REJECT -> android.os.VibrationEffect.EFFECT_DOUBLE_CLICK
    else -> return null
  }
  return android.os.VibrationEffect.createPredefined(effect)
}

/**
 * Everything a run will need, found before the first key rather than under it.
 *
 * All of this is cheap the second time and none of it is the first: a service
 * looked up across processes, an audio track opened with the mixer. Paid at
 * the start of a run they are nothing; paid on the third key of a song they
 * are the stutter somebody noticed.
 */
private fun warmUp(context: android.content.Context) {
  vibrator(context)
}
