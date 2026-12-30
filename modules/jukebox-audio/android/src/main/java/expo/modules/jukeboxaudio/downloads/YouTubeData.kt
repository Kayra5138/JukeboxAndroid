package expo.modules.jukeboxaudio.downloads

import org.json.JSONObject
import java.net.URI
import java.net.URLEncoder

/** Playlist previews are expanded into individually validated video jobs. */
object YouTubeData {
  private val videoId = Regex("[A-Za-z0-9_-]{11}")
  private val hosts = setOf("youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be")

  fun url(id: String): String {
    if (!videoId.matches(id)) throw YouTubeTrouble(Failure.INVALID_VIDEO)
    return "https://www.youtube.com/watch?v=$id"
  }

  /**
   * The address of a file to fetch as it is, not a video: a podcast's episode.
   * A web address and nothing else, of a length an address is.
   */
  fun direct(address: String): String {
    val value = address.trim()
    if (value.length !in 10..2000 || !(value.startsWith("https://") || value.startsWith("http://"))) throw YouTubeTrouble(Failure.INVALID_VIDEO)
    return value
  }

  /** Where a job's video is fetched from: its own address for a file, YouTube's for a video. */
  fun urlOf(video: JSONObject): String =
    if (video.optBoolean("direct")) direct(video.optString("url")) else url(video.getString("id"))

  fun input(text: String): String {
    val value = text.trim()
    if (value.isEmpty() || value.length > 500) throw YouTubeTrouble(Failure.QUERY)
    if (!value.contains("://") && !value.startsWith("www.") &&
      !value.startsWith("youtu.be/") && !value.startsWith("youtube.com/") &&
      !value.startsWith("music.youtube.com/") && !value.startsWith("m.youtube.com/")) return "ytsearch20:$value"
    val uri = URI(if (value.contains("://")) value else "https://$value")
    if (!(uri.scheme?.lowercase() in setOf("http", "https") && uri.host?.lowercase() in hosts && uri.userInfo == null && uri.port == -1)) {
      throw YouTubeTrouble(Failure.VIDEO_LINK)
    }
    val segments = uri.path.orEmpty().split('/').filter { it.isNotEmpty() }
    val id = when {
      uri.host?.lowercase()?.endsWith("youtu.be") == true -> segments.firstOrNull()
      segments.firstOrNull() in setOf("shorts", "embed", "live") -> segments.getOrNull(1)
      uri.path == "/watch" -> uri.rawQuery.orEmpty().split('&').firstOrNull { it.startsWith("v=") }?.substring(2)
      else -> null
    }
    if (id == null || !videoId.matches(id)) throw YouTubeTrouble(Failure.NOT_A_VIDEO)
    return url(id)
  }

  fun playlistQuery(text: String): String {
    val value = text.trim()
    if (value.length !in 1..500) throw YouTubeTrouble(Failure.PLAYLIST_QUERY)
    if (value.contains("://") || value.startsWith("www.") || value.startsWith("youtube.com/") ||
      value.startsWith("m.youtube.com/") || value.startsWith("music.youtube.com/") || value.startsWith("youtu.be/")) return playlistInput(value)
    return "https://www.youtube.com/results?search_query=${URLEncoder.encode(value, "UTF-8")}&sp=EgIQAw%3D%3D"
  }

  fun playlists(json: JSONObject): List<JSONObject> {
    val entries = json.optJSONArray("entries") ?: return emptyList()
    return (0 until entries.length()).mapNotNull { index ->
      val item = entries.optJSONObject(index) ?: return@mapNotNull null
      val url = runCatching { playlistInput(item.optString("url")) }.getOrNull() ?: return@mapNotNull null
      val thumbs = item.optJSONArray("thumbnails")
      val thumbnail = item.optString("thumbnail").takeIf { it.startsWith("https://") }
        ?: thumbs?.optJSONObject(thumbs.length() - 1)?.optString("url")?.takeIf { it.startsWith("https://") }
      JSONObject().put("id", url.substringAfter("list=")).put("url", url).put("kind", "playlist")
        .put("title", item.optString("title").ifBlank { "YouTube playlist" })
        .put("channel", item.optString("channel").takeUnless { it == "null" } ?: "")
        .put("thumbnail", thumbnail ?: JSONObject.NULL).put("duration", JSONObject.NULL)
    }.distinctBy { it.getString("id") }.take(20)
  }

  fun playlistInput(text: String): String {
    val value = text.trim()
    if (value.length !in 1..500) throw YouTubeTrouble(Failure.PLAYLIST_LINK)
    val uri = URI(if (value.contains("://")) value else "https://$value")
    if (!(uri.scheme?.lowercase() in setOf("http", "https") && uri.host?.lowercase() in hosts && uri.userInfo == null && uri.port == -1)) {
      throw YouTubeTrouble(Failure.PLAYLIST_LINK)
    }
    val id = uri.rawQuery.orEmpty().split('&').firstOrNull { it.startsWith("list=") }?.substring(5)
    if (id == null || !Regex("[A-Za-z0-9_-]{2,150}").matches(id)) throw YouTubeTrouble(Failure.NO_PLAYLIST)
    return "https://www.youtube.com/playlist?list=$id"
  }

  fun video(json: JSONObject): JSONObject? {
    val id = json.optString("id")
    if (json.optString("availability") in setOf("private", "premium_only", "subscriber_only") || json.optString("title") in setOf("[Deleted video]", "[Private video]") || !videoId.matches(id) || json.optBoolean("is_live") || json.optString("live_status") in setOf("is_live", "is_upcoming")) return null
    val thumbs = json.optJSONArray("thumbnails")
    val thumbnail = json.optString("thumbnail").takeIf { it.startsWith("https://") }
      ?: (if (thumbs != null && thumbs.length() > 0) thumbs.optJSONObject(thumbs.length() - 1)?.optString("url") else null)
        ?.takeIf { it.startsWith("https://") }
    return JSONObject().put("id", id).put("url", url(id))
      .put("title", json.optString("title").ifBlank { "YouTube audio" })
      .put("channel", json.optString("channel").ifBlank { json.optString("uploader") })
      .put("thumbnail", thumbnail ?: JSONObject.NULL)
      .put("duration", json.optDouble("duration").takeIf { it.isFinite() && it > 0 } ?: JSONObject.NULL)
      .also { about(json, it) }
  }

  /**
   * What else a search tells of a video, for the card a hold on its row
   * opens (21 Dec, Kayra): how often it was watched, when it came out, where
   * its channel is and the start of what it says of itself. A search reads
   * them all only now and then, and each is left out where it said nothing.
   */
  private fun about(json: JSONObject, into: JSONObject) {
    json.optLong("view_count", -1L).takeIf { it >= 0 }?.let { into.put("views", it) }
    val stamp = json.optLong("timestamp", 0L).takeIf { it > 0 } ?: json.optLong("release_timestamp", 0L).takeIf { it > 0 }
    val day = Regex("(\\d{4})(\\d{2})(\\d{2})").matchEntire(json.optString("upload_date"))?.destructured
    when {
      stamp != null -> into.put("published", stamp * 1000)
      day != null -> into.put("published", java.time.LocalDate.of(day.component1().toInt(), day.component2().toInt(), day.component3().toInt())
        .atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli())
    }
    listOf("channel_url", "uploader_url").map { json.optString(it) }.firstOrNull { it.startsWith("https://") }
      ?.let { into.put("channelUrl", it) }
    json.optString("description").trim().takeUnless { it.isEmpty() || it == "null" }?.let { into.put("description", it.take(600)) }
  }

  fun results(json: JSONObject, limit: Int = 20): List<JSONObject> {
    val entries = json.optJSONArray("entries") ?: return listOfNotNull(video(json))
    return (0 until entries.length()).mapNotNull { entries.optJSONObject(it)?.let(::video) }
      .distinctBy { it.getString("id") }.take(limit)
  }

  /**
   * Whether the extractor left a video alone because it was told to: what it
   * prints when a video does not pass the filter it was given. It prints it
   * and ends as if all were well, with no file, so this line is the only
   * place a live stream is told from a download that went missing.
   */
  fun filteredOut(output: String): Boolean = output.contains("does not pass filter")

  fun folder(value: String): String {
    val parts = value.trim('/').split('/')
    if (parts.firstOrNull() != "Music" || parts.any { it.isBlank() || it == "." || it == ".." || it.contains('\\') }) {
      throw YouTubeTrouble(Failure.FOLDER)
    }
    return parts.joinToString("/")
  }

  fun map(json: JSONObject): Map<String, Any?> = json.keys().asSequence().associateWith { key ->
    val value = json.get(key)
    when (value) {
      JSONObject.NULL -> null
      is JSONObject -> map(value)
      else -> value
    }
  }
}
