package expo.modules.jukeboxaudio.dj

import android.content.Context
import android.os.Process
import android.util.Log
import expo.modules.jukeboxaudio.game.Decode
import org.json.JSONObject
import java.io.File

/** Where the tempos found are kept, by track id, and the keys. */
private const val FILE = "dj-bpm.json"
private const val KEYS_FILE = "dj-key.json"

/** How many found between two writings of the file, so that a scan stopped half way has kept most of what it found. */
private const val WRITE_EVERY = 20

/**
 * The tempo and the key of every song in the library, found in the background while the
 * DJ screen is open (8 Dec, Kayra: the songs to choose from with their BPM,
 * and those that go with a deck): each decoded the game's quick way, mono
 * and at a quarter of the rate ([Decode]), and listened to as a deck
 * listens ([Beats.fromMono]); half a second or so an MP3. Kept, so that
 * each song is listened to once; a song put on a deck is listened to again,
 * in full, and what that finds is kept over this.
 */
internal object BpmScan {
  private val lock = Any()
  private var found: HashMap<String, Double>? = null
  private var keys: HashMap<String, Int>? = null
  private var worker: Thread? = null
  @Volatile private var wanted: List<String> = emptyList()
  @Volatile private var stopped = true
  @Volatile var done = 0
    private set
  @Volatile var total = 0
    private set

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE)

  private fun loaded(context: Context): HashMap<String, Double> = synchronized(lock) {
    found ?: HashMap<String, Double>().also { map ->
      runCatching {
        val json = JSONObject(file(context).readText())
        for (key in json.keys()) map[key] = json.getDouble(key)
      }
      found = map
    }
  }

  private fun keysLoaded(context: Context): HashMap<String, Int> = synchronized(lock) {
    keys ?: HashMap<String, Int>().also { map ->
      runCatching {
        val json = JSONObject(File(context.noBackupFilesDir, KEYS_FILE).readText())
        for (name in json.keys()) map[name] = json.getInt(name)
      }
      keys = map
    }
  }

  private fun write(context: Context) {
    val copy = synchronized(lock) { HashMap(found ?: return) }
    val keyCopy = synchronized(lock) { HashMap(keys ?: emptyMap()) }
    runCatching { file(context).writeText(JSONObject(copy as Map<*, *>).toString()) }
    runCatching { File(context.noBackupFilesDir, KEYS_FILE).writeText(JSONObject(keyCopy as Map<*, *>).toString()) }
  }

  /** Every key heard, by track id; -1 for a song listened to in which none was. */
  fun allKeys(context: Context): Map<String, Int> = synchronized(lock) { HashMap(keysLoaded(context)) }

  /** Whether [trackId] has been listened to for both its tempo and its key. */
  private fun known(context: Context, trackId: String) = trackId in loaded(context) && trackId in keysLoaded(context)

  /** Every tempo found, by track id; 0 for a song listened to in which no beat was found. */
  fun all(context: Context): Map<String, Double> = synchronized(lock) { HashMap(loaded(context)) }

  /** What a deck found, listening to the whole song in stereo: kept over the scan's. */
  fun remember(context: Context, trackId: String, bpm: Double, key: Int) {
    synchronized(lock) {
      loaded(context)[trackId] = bpm
      keysLoaded(context)[trackId] = key
    }
    write(context)
  }

  /** The songs of [trackIds] not yet listened to, listened to in turn, until [stop]. */
  fun scan(context: Context, trackIds: List<String>) {
    val app = context.applicationContext
    val left = synchronized(lock) { trackIds.filter { !known(app, it) } }
    wanted = left
    total = trackIds.size
    done = trackIds.size - left.size
    stopped = false
    synchronized(lock) {
      if (worker?.isAlive == true) return
      worker = Thread({ work(app) }, "dj-bpm-scan").also { it.start() }
    }
  }

  fun stop() {
    stopped = true
  }

  private fun work(context: Context) {
    Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND)
    var since = 0
    val started = System.currentTimeMillis()
    var listened = 0
    while (!stopped) {
      val next = synchronized(lock) { wanted.firstOrNull { !known(context, it) } } ?: break
      val song = runCatching { Decode.song(context, next) }.getOrNull()
      val bpm = song?.let { runCatching { Beats.fromMono(it.samples, it.rate.toDouble())?.bpm }.getOrNull() } ?: 0.0
      val key = song?.let { runCatching { Keys.fromMono(it.samples, it.rate.toDouble()) }.getOrNull() } ?: -1
      synchronized(lock) {
        // A tempo a deck heard, or one already found, stands; only what is missing is written.
        if (next !in loaded(context)) loaded(context)[next] = bpm
        keysLoaded(context)[next] = key
      }
      done++
      listened++
      if (++since >= WRITE_EVERY) {
        since = 0
        write(context)
      }
    }
    write(context)
    Log.i(TAG, "bpm scan: $listened songs in ${(System.currentTimeMillis() - started) / 1000} s, $done of $total known")
    synchronized(lock) { worker = null }
  }
}
