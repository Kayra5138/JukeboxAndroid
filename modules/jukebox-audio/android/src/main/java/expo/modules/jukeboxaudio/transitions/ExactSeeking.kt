package expo.modules.jukeboxaudio.transitions

import android.content.Context
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.drm.DrmSessionManagerProvider
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.extractor.mp3.Mp3Extractor
import androidx.media3.extractor.text.SubtitleParser
import expo.modules.jukeboxaudio.Tapes

/**
 * How the players find their way to a place in a file: the main player, and
 * the one that decodes the next song's opening ahead for the crossfade
 * (`Prefix.kt`), which must read a file exactly as the main player will.
 *
 * An MP3 is found its way around by a table of a hundred entries, or by
 * assuming every frame is the same size, and either lands a seek near the
 * place rather than on it, and calls wherever it landed by the name it was
 * asked for. Come to a place in a song by a seek -- dragged to, the queue put
 * back at the place it was left, the player started again after a stall --
 * the numbers the player went by were off from its music by as much as the
 * seek missed, a few hundred milliseconds or a second, for the rest of the
 * song, and a crossfade booked by them came that far off (27 Nov, Kayra).
 * Read through to count its frames, the file is found its way around exactly
 * ([ExactMp3Extractor]). Media3's own flag for that, set here as well, is
 * only for a file with no table at all, and nearly every song has one (7 Dec,
 * measured: still a second off after the time bar was dragged).
 *
 * Exactly for songs, which are short and on the phone, so that reading one
 * through costs next to nothing. Not for a tape, an hour or more long, where
 * a jump far in would read all of it first, and which is never crossfaded.
 */
@UnstableApi
object ExactSeeking {
  /** For a player that only ever plays songs: the one decoding the next song's opening. */
  fun songs(context: Context): MediaSource.Factory = Trimmed(context, whole(context))

  private fun whole(context: Context): MediaSource.Factory =
    DefaultMediaSourceFactory(context, ExactMp3ExtractorsFactory(DefaultExtractorsFactory().setMp3ExtractorFlags(Mp3Extractor.FLAG_ENABLE_INDEX_SEEKING)))

  /** For the main player: songs exactly, tapes as they come (see above). */
  fun songsNotTapes(context: Context): MediaSource.Factory = SongsNotTapes(context)
}

/** [whole]'s songs, each cut to the part of it that is played: see [Trims.cut]. */
@UnstableApi
private class Trimmed(private val context: Context, private val whole: MediaSource.Factory) : MediaSource.Factory by whole {
  override fun setDrmSessionManagerProvider(provider: DrmSessionManagerProvider): MediaSource.Factory = apply { whole.setDrmSessionManagerProvider(provider) }

  override fun setLoadErrorHandlingPolicy(policy: LoadErrorHandlingPolicy): MediaSource.Factory = apply { whole.setLoadErrorHandlingPolicy(policy) }

  override fun createMediaSource(item: MediaItem): MediaSource = Trims.cut(context, item, whole.createMediaSource(item))
}

@UnstableApi
private class SongsNotTapes(private val context: Context) : MediaSource.Factory {
  private val exact = ExactSeeking.songs(context)
  private val near: MediaSource.Factory = DefaultMediaSourceFactory(context)

  override fun setDrmSessionManagerProvider(provider: DrmSessionManagerProvider): MediaSource.Factory = apply {
    exact.setDrmSessionManagerProvider(provider)
    near.setDrmSessionManagerProvider(provider)
  }

  override fun setLoadErrorHandlingPolicy(policy: LoadErrorHandlingPolicy): MediaSource.Factory = apply {
    exact.setLoadErrorHandlingPolicy(policy)
    near.setLoadErrorHandlingPolicy(policy)
  }

  override fun experimentalParseSubtitlesDuringExtraction(parse: Boolean): MediaSource.Factory = apply {
    exact.experimentalParseSubtitlesDuringExtraction(parse)
    near.experimentalParseSubtitlesDuringExtraction(parse)
  }

  override fun setSubtitleParserFactory(factory: SubtitleParser.Factory): MediaSource.Factory = apply {
    exact.setSubtitleParserFactory(factory)
    near.setSubtitleParserFactory(factory)
  }

  override fun getSupportedTypes(): IntArray = exact.supportedTypes

  override fun createMediaSource(item: MediaItem): MediaSource =
    (if (Tapes.isTape(context, item)) near else exact).createMediaSource(item)
}
