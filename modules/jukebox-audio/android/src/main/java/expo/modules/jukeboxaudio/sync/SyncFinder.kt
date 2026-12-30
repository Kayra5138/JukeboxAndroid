package expo.modules.jukeboxaudio.sync

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Build
import android.util.Log

/** A desktop found on the network: its id and name from its announcement, and where it listens. */
internal data class Found(val id: String, val name: String, val address: String)

/**
 * Desktops that announce themselves on the network as `_jukebox._tcp`, found
 * with Android's own NsdManager (docs/sync-protocol.md §2). Only a help: on
 * some networks and phones nothing is found, Kayra's own among them (the
 * desktop's firewall drops the questions), and an address typed by hand or
 * remembered from a pairing does as well.
 */
internal class SyncFinder(context: Context, private val onFound: (List<Found>) -> Unit) {
  private val nsd = context.applicationContext.getSystemService(Context.NSD_SERVICE) as NsdManager
  private val found = LinkedHashMap<String, Found>()
  private var listening: NsdManager.DiscoveryListener? = null

  fun start() {
    if (listening != null) return
    val listener = object : NsdManager.DiscoveryListener {
      override fun onDiscoveryStarted(type: String) = Unit
      override fun onDiscoveryStopped(type: String) = Unit
      override fun onStartDiscoveryFailed(type: String, code: Int) {
        Log.w(TAG, "sync: finding failed to start ($code)")
      }
      override fun onStopDiscoveryFailed(type: String, code: Int) = Unit
      override fun onServiceFound(info: NsdServiceInfo) = resolve(info)
      override fun onServiceLost(info: NsdServiceInfo) {
        synchronized(found) { found.values.removeAll { it.name == info.serviceName } }
        tell()
      }
    }
    listening = listener
    runCatching { nsd.discoverServices("_jukebox._tcp", NsdManager.PROTOCOL_DNS_SD, listener) }
  }

  fun stop() {
    listening?.let { runCatching { nsd.stopServiceDiscovery(it) } }
    listening = null
  }

  @Suppress("DEPRECATION")
  private fun resolve(info: NsdServiceInfo) {
    nsd.resolveService(info, object : NsdManager.ResolveListener {
      override fun onResolveFailed(info: NsdServiceInfo, code: Int) = Unit
      override fun onServiceResolved(info: NsdServiceInfo) {
        val all = if (Build.VERSION.SDK_INT >= 34) info.hostAddresses else listOfNotNull(info.host)
        // IPv4 first, the address people know; an IPv6 link-local one (fe80::…%wlan0) only reaches with its scope and reads as noise.
        val chosen = all.firstOrNull { it is java.net.Inet4Address }
          ?: all.firstOrNull { !it.isLinkLocalAddress && !it.isLoopbackAddress }
          ?: return
        val host = chosen.hostAddress ?: return
        val id = info.attributes["id"]?.decodeToString() ?: return
        val name = info.attributes["name"]?.decodeToString() ?: info.serviceName
        val address = if (host.contains(':')) "[$host]:${info.port}" else "$host:${info.port}"
        synchronized(found) { found[id] = Found(id, name, address) }
        tell()
      }
    })
  }

  private fun tell() = onFound(synchronized(found) { found.values.toList() })

  companion object {
    private const val TAG = "JukeboxSync"
  }
}
