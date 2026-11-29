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
 * How the players find their way to a place in a file, the main player's and
 * the crossfade's tail alike, so that one place in a song is the same music
 * on both.
 *
 * An MP3 is found its way around by a table of a hundred entries, or by
 * assuming every frame is the same size, and either lands a seek near the
 * place rather than on it, and calls wherever it landed by the name it was
 * asked for. The tail always comes to the end of a song by a seek, and is
 * made to seek exactly, by reading the file through to count its frames. The
 * main player had the near seek: come to a place in a song by a seek of its
 * own -- dragged to, the queue put back at the place it was left, the player
 * started again after a stall -- the numbers it went by were off from its
 * music by as much as the seek missed, a few hundred milliseconds or a
 * second, for the rest of the song. The tail, set by those numbers, was then
 * that far back in the music, and the last second before a crossfade was
 * heard twice (27 Nov, Kayra).
 *
 * Exactly for songs, which are short and on the phone, so that reading one
 * through costs next to nothing. Not for a tape, an hour or more long, where
 * a jump far in would read all of it first, and which is never crossfaded.
 */
@UnstableApi
object ExactSeeking {
  /** For a player that only ever plays songs: the crossfade's tail. */
  fun songs(context: Context): MediaSource.Factory =
    DefaultMediaSourceFactory(context, DefaultExtractorsFactory().setMp3ExtractorFlags(Mp3Extractor.FLAG_ENABLE_INDEX_SEEKING))

  /** For the main player: songs exactly, tapes as they come (see above). */
  fun songsNotTapes(context: Context): MediaSource.Factory = SongsNotTapes(context)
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
