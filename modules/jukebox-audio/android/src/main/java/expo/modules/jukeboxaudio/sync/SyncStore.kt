package expo.modules.jukeboxaudio.sync

import android.content.Context
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.util.Base64
import java.util.UUID

/** A device this phone is paired with: its id and name, the pair key, where it was found and when it last synced. */
internal data class Paired(
  val id: String,
  val name: String,
  val key: ByteArray,
  /** Every address it has given, host:port, the one that last worked first. */
  val addresses: List<String>,
  val lastSync: Long
) {
  fun toJson(): JSONObject = JSONObject()
    .put("id", id)
    .put("name", name)
    .put("key", Base64.getEncoder().encodeToString(key))
    .put("addresses", JSONArray(addresses))
    .put("lastSync", lastSync)

  companion object {
    fun fromJson(json: JSONObject): Paired? = runCatching {
      val addresses = json.optJSONArray("addresses") ?: JSONArray()
      Paired(
        json.getString("id"),
        json.getString("name"),
        Base64.getDecoder().decode(json.getString("key")),
        (0 until addresses.length()).map { addresses.getString(it) },
        json.optLong("lastSync")
      )
    }.getOrNull()
  }
}

/**
 * What the sync keeps of itself (docs/sync-protocol.md §3): this phone's own
 * device id, made once and kept for as long as the app is installed, and the
 * devices it is paired with, each with its pair key. Kept in the app's own
 * private preferences, which nothing else on the phone can read; the pairing's
 * secret is never kept, only the key drawn from it.
 */
internal object SyncStore {
  private const val FILE = "jukebox-sync"

  private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** This phone's id: a UUID made the first time it is asked for. */
  @Synchronized
  fun deviceId(context: Context): String {
    val prefs = prefs(context)
    prefs.getString("id", null)?.let { return it }
    val made = UUID.randomUUID().toString()
    prefs.edit().putString("id", made).apply()
    return made
  }

  /** What this phone calls itself to the desktop: the name the phone was given, or its model. */
  fun deviceName(context: Context): String =
    runCatching { Settings.Global.getString(context.contentResolver, Settings.Global.DEVICE_NAME) }.getOrNull()?.takeIf { it.isNotBlank() }
      ?: Build.MODEL

  @Synchronized
  fun paired(context: Context): List<Paired> {
    val json = runCatching { JSONArray(prefs(context).getString("paired", "[]")) }.getOrElse { JSONArray() }
    return (0 until json.length()).mapNotNull { Paired.fromJson(json.getJSONObject(it)) }
  }

  @Synchronized
  private fun write(context: Context, all: List<Paired>) {
    prefs(context).edit().putString("paired", JSONArray(all.map { it.toJson() }).toString()).apply()
  }

  /** [device] kept, in place of any earlier pairing with the same id. */
  @Synchronized
  fun keep(context: Context, device: Paired) {
    write(context, paired(context).filter { it.id != device.id } + device)
  }

  @Synchronized
  fun forget(context: Context, id: String) {
    write(context, paired(context).filter { it.id != id })
  }

  /** [address] put first for [id], as the one that last worked. */
  @Synchronized
  fun worked(context: Context, id: String, address: String) {
    write(context, paired(context).map { if (it.id == id) it.copy(addresses = listOf(address) + (it.addresses - address)) else it })
  }

  @Synchronized
  fun synced(context: Context, id: String, at: Long) {
    write(context, paired(context).map { if (it.id == id) it.copy(lastSync = at) else it })
  }
}
