package expo.modules.jukeboxaudio.transitions

import android.content.Context
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.ClippingMediaSource
import androidx.media3.exoplayer.source.MediaSource
import expo.modules.jukeboxaudio.Tapes
import org.json.JSONObject
import java.io.File

/** Said of a song to be played from end to end whatever its trim: the Tiles game's, whose chart is made of the whole recording. */
internal const val EXTRA_WHOLE = "jukebox.whole"

/** The least of a song a trim may leave. */
internal const val LEAST_LEFT_MS = 1_000L

/**
 * The part of a song that is played (28 Dec, Kayra): from [fromMs] to [toMs]
 * of its file, or to its end where that is null. The file is never touched.
 */
data class Trim(val fromMs: Long, val toMs: Long?) {
  /**
   * What of this holds for a file [durationMs] long, or null where the song
   * is to be played whole: a trim made for a file since replaced by a shorter
   * one, or one that leaves next to nothing. A length not known passes.
   */
  fun within(durationMs: Long?): Trim? {
    val known = durationMs?.takeIf { it > 0 }
    val to = toMs?.takeIf { known == null || it < known }
    val end = to ?: known
    if (fromMs < 0 || (end != null && end - fromMs < LEAST_LEFT_MS)) return null
    return if (fromMs == 0L && to == null) null else Trim(fromMs, to)
  }
}

/**
 * Every song's trim, by its id, written where the service can read them: as
 * the transitions are (see [TransitionStore]), a song begun from a headset
 * with no JavaScript running is played trimmed all the same.
 */
object Trims {
  private const val FILE = "trims.json"

  @Volatile private var held: Map<String, Trim>? = null

  private fun file(context: Context) = File(context.filesDir, FILE)

  fun all(context: Context): Map<String, Trim> =
    held ?: runCatching { file(context).takeIf { it.isFile }?.let { read(it.readText()) } }.getOrNull().orEmpty().also { held = it }

  /** All of them, as the app has them now. Answers the songs whose trim is another than it was. */
  fun write(context: Context, trims: Map<String, Trim>): Set<String> {
    val before = all(context)
    val changed = (before.keys + trims.keys).filterTo(HashSet()) { before[it] != trims[it] }
    if (changed.isEmpty()) return changed
    held = trims
    runCatching {
      // Through a temporary file, so a write cut short leaves what was there.
      val target = file(context)
      val temporary = File(target.parentFile, "$FILE.part")
      temporary.writeText(text(trims))
      if (!temporary.renameTo(target)) temporary.delete()
    }
    return changed
  }

  internal fun read(text: String): Map<String, Trim> {
    val body = JSONObject(text)
    return body.keys().asSequence().associateWith { id ->
      val one = body.getJSONObject(id)
      Trim(one.getLong("from"), if (one.isNull("to")) null else one.getLong("to"))
    }
  }

  internal fun text(trims: Map<String, Trim>): String =
    JSONObject().also { body -> trims.forEach { (id, trim) -> body.put(id, JSONObject().put("from", trim.fromMs).put("to", trim.toMs ?: JSONObject.NULL)) } }.toString()

  /** What of [item] is played, or null for all of it. Never of a tape, whose places are kept in the whole recording. */
  fun of(context: Context, item: MediaItem): Trim? {
    val trim = all(context)[item.mediaId] ?: return null
    if (Tapes.isTape(context, item) || item.mediaMetadata.extras?.getBoolean(EXTRA_WHOLE) == true) return null
    val seconds = item.mediaMetadata.extras?.getDouble("jukebox.durationSec", -1.0) ?: -1.0
    return trim.within((seconds * 1000).toLong())
  }

  /** How long [item] plays for, trimmed; nought where its length is not known. */
  fun playedMs(context: Context, item: MediaItem): Long {
    val whole = ((item.mediaMetadata.extras?.getDouble("jukebox.durationSec", -1.0) ?: -1.0) * 1000).toLong().coerceAtLeast(0L)
    val trim = of(context, item) ?: return whole
    val end = trim.toMs ?: whole.takeIf { it > 0 } ?: return 0L
    return end - trim.fromMs
  }

  /**
   * [source], the whole of [item], cut to what is played of it. Done where
   * the players open a song and nowhere else, so that everything told by a
   * player -- the length, the place, the end the crossfade is reckoned from,
   * the notification's bar and the car's -- is the trimmed song's without
   * knowing of it, however the song came to be in the queue.
   */
  @OptIn(UnstableApi::class)
  fun cut(context: Context, item: MediaItem, source: MediaSource): MediaSource {
    val trim = of(context, item) ?: return source
    return ClippingMediaSource.Builder(source)
      .setStartPositionMs(trim.fromMs)
      .setEndPositionMs(trim.toMs ?: C.TIME_END_OF_SOURCE)
      // A file that cannot be found one's way around in is played rather than refused.
      .setAllowUnseekableMedia(true)
      .build()
  }
}

/**
 * Puts a trim just changed into a queue already made. A song is opened as it
 * joins the queue, so the ones waiting in it are opened again; the one
 * playing is left as it is, and seen to once another has taken its place.
 */
@OptIn(UnstableApi::class)
class TrimWatch(private val context: Context, private val player: ExoPlayer) : Player.Listener {
  private val waiting = HashSet<String>()

  /** What decodes the next song's opening, which is of another place once its trim is another. */
  internal var openings: PrefixWatch? = null

  /** Where in its file the song playing begins, as it was opened: what is timed to the recording is that much further on than the player says. */
  fun startMs(): Long {
    val timeline = player.currentTimeline
    if (timeline.isEmpty) return 0L
    return timeline.getWindow(player.currentMediaItemIndex, Timeline.Window()).positionInFirstPeriodMs.coerceAtLeast(0L)
  }

  fun changed(ids: Set<String>) {
    waiting.addAll(ids)
    apply()
    openings?.forget(ids)
  }

  override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
    // Come round to itself, it starts again, and by its new trim: opened anew, which costs that one loop its joined end.
    if (waiting.isNotEmpty()) apply(again = reason == Player.MEDIA_ITEM_TRANSITION_REASON_REPEAT)
  }

  private fun apply(again: Boolean = false) {
    val now = player.currentMediaItemIndex
    val left = HashSet<String>()
    for (index in 0 until player.mediaItemCount) {
      val item = player.getMediaItemAt(index)
      if (item.mediaId !in waiting) continue
      if (index == now && !again) {
        left.add(item.mediaId)
        continue
      }
      /*
        The player keeps a source it takes to be the same file, and goes by the
        address and this key alone. The key is for a cache, which these
        players have none of, so it is free to say that this is another.
      */
      val trim = Trims.of(context, item)
      player.replaceMediaItem(index, item.buildUpon().setCustomCacheKey("trim:${trim?.fromMs}:${trim?.toMs}").build())
    }
    waiting.clear()
    waiting.addAll(left)
  }
}

/** The running service's, for the module to reach; null while there is none, and the next to start reads the file. */
object TrimWatches {
  @Volatile var running: TrimWatch? = null
}
