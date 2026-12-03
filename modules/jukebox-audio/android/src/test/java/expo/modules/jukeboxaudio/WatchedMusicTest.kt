package expo.modules.jukeboxaudio

import java.io.StringReader
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Of Google's record of what was watched on YouTube, only the songs heard on
 * YouTube Music are handed on, each entry as it was written ([watchedMusic]).
 */
class WatchedMusicTest {
  private fun cell(link: String, title: String) =
    "<div class=\"outer-cell mdl-cell\"><div class=\"mdl-grid\"><div class=\"content-cell\">" +
      "<a href=\"$link\">$title</a> adlı videoyu izlediniz<br>2 Ara 2026 18:15:45 GMT+03:00<br></div></div></div>"

  @Test
  fun tellsTheRecordByItsStart() {
    assertEquals(Watched.PAGE, watchedKind("<html><style>x</style>" + cell("https://www.youtube.com/watch?v=aaaaaaaaaaa", "A")))
    assertEquals(Watched.JSON, watchedKind("[{\n  \"header\": \"YouTube\",\n  \"titleUrl\": \"https://www.youtube.com/watch?v=aaaaaaaaaaa\""))
    assertNull(watchedKind("artist,album,track,date\n"))
    assertNull(watchedKind("[{\"endTime\": \"2023-01-01 10:00\", \"msPlayed\": 1}]"))
  }

  @Test
  fun keepsOnlyTheSongsOfThePage() {
    // Read in small pieces, so that entries are split across them.
    val page = "<html><head><style>" + "x".repeat(70_000) + "</style></head><body>" +
      cell("https://music.youtube.com/watch?v=aaaaaaaaaa1", "Song One") +
      cell("https://www.youtube.com/watch?v=bbbbbbbbbb2", "Cats") +
      cell("https://music.youtube.com/watch?v=cccccccccc3", "Song Two") +
      "</body></html>"
    val kept = watchedMusic(StringReader(page), Watched.PAGE)!!
    assertTrue(kept.contains("Song One"))
    assertTrue(kept.contains("Song Two"))
    assertFalse(kept.contains("Cats"))
    assertFalse(kept.contains("xxxx"))
  }

  @Test
  fun keepsOnlyTheSongsOfTheJson() {
    val json = """[{
  "header": "YouTube Music",
  "title": "Watched A {strange} \"song\"",
  "titleUrl": "https://music.youtube.com/watch?v=aaaaaaaaaa1",
  "subtitles": [{ "name": "Band - Topic", "url": "https://www.youtube.com/channel/UCa" }],
  "time": "2026-12-02T15:15:45.123Z"
},{
  "header": "YouTube",
  "title": "Watched cats }",
  "titleUrl": "https://www.youtube.com/watch?v=bbbbbbbbbb2",
  "time": "2026-12-02T15:10:00.000Z"
}]"""
    val kept = watchedMusic(StringReader(json), Watched.JSON)!!
    assertTrue(kept.startsWith("[{") && kept.endsWith("}]"))
    assertTrue(kept.contains("A {strange} \\\"song\\\""))
    assertTrue(kept.contains("Band - Topic"))
    assertFalse(kept.contains("cats"))
  }
}
