package expo.modules.jukeboxaudio.sync

import android.content.Context
import android.net.wifi.WifiManager
import android.util.Log
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetSocketAddress
import kotlin.concurrent.thread

/** Where a desktop says it is there: the same number as the port it listens on, in UDP (docs/sync-protocol.md §2). */
internal const val HELLO_PORT = 47123

/**
 * A desktop's "here I am", heard on the network while the app is in front
 * (docs/sync-protocol.md §2 `hello`; 11 Dec, Kayra: Jukebox opened on the
 * computer, the phone should be with it at once). The desktop cannot reach
 * the phone, which only ever connects to it; what it can do is say so to the
 * whole network as it opens, as it comes to the front, and now and then,
 * and the phone, hearing it, connects. Sent by the desktop, so nothing on
 * its firewall has to let anything in.
 *
 * [onHello] is told the desktop's id and the address it listens at. Plain
 * words over the network, saying only what its mDNS announcement says.
 */
internal class SyncHello(context: Context, private val onHello: (id: String, address: String) -> Unit) {
  private val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
  // Some phones' Wi-Fi lets no broadcast through to an app that has not asked for it.
  private val lock = wifi.createMulticastLock("jukebox-hello").apply { setReferenceCounted(false) }
  @Volatile private var socket: DatagramSocket? = null

  fun start() {
    if (socket != null) return
    val made = runCatching {
      DatagramSocket(null).apply {
        reuseAddress = true
        broadcast = true
        bind(InetSocketAddress(HELLO_PORT))
      }
    }.getOrElse {
      Log.w(TAG, "sync: hello not listened for: $it")
      return
    }
    socket = made
    runCatching { lock.acquire() }
    thread(name = "sync-hello", isDaemon = true) {
      val buffer = ByteArray(1024)
      while (socket === made) {
        val packet = DatagramPacket(buffer, buffer.size)
        try {
          made.receive(packet)
        } catch (_: Exception) {
          break
        }
        val said = runCatching { JSONObject(String(packet.data, 0, packet.length, Charsets.UTF_8)) }.getOrNull() ?: continue
        if (said.optString("t") != "hello") continue
        val id = said.optString("id").takeIf { it.isNotBlank() } ?: continue
        val port = said.optInt("port", HELLO_PORT)
        val host = packet.address?.hostAddress ?: continue
        onHello(id, "$host:$port")
      }
    }
  }

  fun stop() {
    val was = socket ?: return
    socket = null
    runCatching { was.close() }
    runCatching { lock.release() }
  }

  private companion object {
    const val TAG = "JukeboxSync"
  }
}
