package expo.modules.jukeboxaudio.sync

import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.security.SecureRandom
import java.util.Base64

/** How long a connection is given to answer the greeting, in milliseconds. */
private const val ANSWER_MS = 8_000

/*
  How long a desktop is given to take the connection: on the home network one
  that is there answers in milliseconds, and one switched off or asleep never
  does. Tried every quarter of a minute while the app is in front (11 Dec),
  eight seconds a try was most of that spent waiting on nobody.
*/
private const val CONNECT_MS = 2_500

/** The port a desktop listens on unless it was taken (docs/sync-protocol.md §1). */
internal const val PORT = 47_123

/** The largest frame either side sends: a mebibyte of plaintext and its tag (docs/sync-protocol.md §1). */
private const val LARGEST = 1_048_592

/**
 * One connection to a desktop (docs/sync-protocol.md §1, §3): a TCP socket,
 * the greeting in the clear, the keys of this connection drawn from the pair
 * key and both nonces, and `ready` each way, which proves both hold the same
 * key; then sealed JSON frames both ways until either side goes. Made by
 * [open], which answers with the link or throws with what went wrong.
 */
internal class SyncLink private constructor(
  private val socket: Socket,
  private val input: DataInputStream,
  private val output: DataOutputStream,
  private val sealer: SyncCrypto.Sealer,
  private val opener: SyncCrypto.Opener,
  /** The desktop's id and name, as its greeting gave them. */
  val peerId: String,
  val peerName: String
) {
  /** Why a connection could not be made, said to the person in their words by the screen. */
  class Refused(val why: String) : IOException(why)

  @Volatile var closed = false
    private set

  /** One frame sent, sealed. From any thread, one at a time. */
  @Synchronized
  fun send(json: JSONObject) {
    output.write(sealer.seal(json.toString().toByteArray(Charsets.UTF_8)))
    output.flush()
  }

  /** The next frame, opened; throws when the connection goes or a frame does not open. The reading thread only. */
  fun receive(): JSONObject {
    val (length, body) = readFrame(input)
    return JSONObject(opener.open(length, body).decodeToString())
  }

  fun close() {
    closed = true
    runCatching { socket.close() }
  }

  companion object {
    private val random = SecureRandom()

    private fun readFrame(input: DataInputStream): Pair<ByteArray, ByteArray> {
      val length = ByteArray(4)
      input.readFully(length)
      val size = ((length[0].toInt() and 0xFF) shl 24) or ((length[1].toInt() and 0xFF) shl 16) or
        ((length[2].toInt() and 0xFF) shl 8) or (length[3].toInt() and 0xFF)
      if (size !in 0..LARGEST) throw Refused("too big")
      val body = ByteArray(size)
      input.readFully(body)
      return length to body
    }

    private fun writePlain(output: DataOutputStream, json: JSONObject) {
      val bytes = json.toString().toByteArray(Charsets.UTF_8)
      output.writeInt(bytes.size)
      output.write(bytes)
      output.flush()
    }

    private fun b64(bytes: ByteArray) = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

    /**
     * A connection to [address] (host:port) made and its keys confirmed: as
     * [myId] / [myName], with the pair key [pairKey], and where it is a
     * pairing, the [pairTag] of the pending QR or code it is for.
     */
    fun open(address: String, myId: String, myName: String, pairKey: ByteArray, pairTag: String? = null): SyncLink {
      val (host, port) = split(address) ?: throw Refused("address")
      val socket = Socket()
      try {
        socket.connect(InetSocketAddress(host, port), CONNECT_MS)
      } catch (error: Exception) {
        runCatching { socket.close() }
        Log.i("JukeboxSync", "sync: $address not reached: $error")
        throw Refused("unreachable")
      }
      try {
        socket.soTimeout = ANSWER_MS
        socket.tcpNoDelay = true
        val input = DataInputStream(socket.getInputStream().buffered())
        val output = DataOutputStream(socket.getOutputStream().buffered())
        val clientNonce = ByteArray(32).also(random::nextBytes)
        val hi = JSONObject().put("t", "hi").put("v", 1).put("id", myId).put("name", myName).put("kind", "phone").put("n", b64(clientNonce))
        if (pairTag != null) hi.put("pair", pairTag)
        writePlain(output, hi)
        val answer = try {
          val (_, body) = readFrame(input)
          JSONObject(body.decodeToString())
        } catch (gone: IOException) {
          // Closed without a word: the desktop knows no key for this phone and no pairing matched.
          throw Refused(if (pairTag != null) "pairing" else "unpaired")
        }
        if (answer.optString("t") != "hi" || answer.optInt("v") != 1) throw Refused("version")
        val serverNonce = Base64.getUrlDecoder().decode(answer.getString("n"))
        val (toServer, toClient) = SyncCrypto.sessionKeys(pairKey, clientNonce, serverNonce)
        val link = SyncLink(
          socket, input, output, SyncCrypto.Sealer(toServer), SyncCrypto.Opener(toClient),
          answer.getString("id"), answer.optString("name")
        )
        val nonces = JSONArray().put(b64(clientNonce)).put(b64(serverNonce))
        link.send(JSONObject().put("t", "ready").put("n", nonces))
        val ready = try {
          link.receive()
        } catch (failed: Exception) {
          throw Refused(if (pairTag != null) "pairing" else "unpaired")
        }
        if (ready.optString("t") != "ready" || ready.optJSONArray("n")?.toString() != nonces.toString()) throw Refused("ready")
        // Waiting from here is the reading thread's, as long as the connection stays.
        socket.soTimeout = 0
        return link
      } catch (error: Exception) {
        runCatching { socket.close() }
        if (error is Refused) throw error
        // Reached, but the greeting or its keys went wrong here: not a matter of the network.
        Log.w("JukeboxSync", "sync: greeting with $address failed", error)
        throw Refused("greeting")
      }
    }

    /** host:port, a host in brackets where it is IPv6; a host alone is at the protocol's own port. */
    fun split(address: String): Pair<String, Int>? {
      if (address.isNotBlank() && address.count { it == ':' } == 0) return address to PORT
      val at = address.lastIndexOf(':')
      if (at <= 0) return null
      val port = address.substring(at + 1).toIntOrNull()?.takeIf { it in 1..65_535 } ?: return null
      val host = address.substring(0, at).removePrefix("[").removeSuffix("]")
      return if (host.isBlank()) null else host to port
    }
  }
}
