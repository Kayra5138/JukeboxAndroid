package expo.modules.jukeboxaudio.sync

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.util.UUID

/**
 * The phone's connection against a stand-in for the desktop written apart
 * from it, in Python (scripts/sync-test-server.py): paired by a typed code,
 * then connected again by the kept key, `have` and `even` each way. Skipped
 * where there is no Python with `cryptography` to run it.
 */
class SyncLinkTest {
  private val server = File("../../../scripts/sync-test-server.py")

  @Test
  fun readsAddressesWithAndWithoutAPort() {
    assertEquals("192.168.0.10" to 47_123, SyncLink.split("192.168.0.10"))
    assertEquals("127.0.0.1" to 47_200, SyncLink.split("127.0.0.1:47200"))
    assertEquals("fe80::1" to 47_123, SyncLink.split("[fe80::1]:47123"))
    assertEquals(null, SyncLink.split("192.168.0.10:"))
    assertEquals(null, SyncLink.split(""))
  }

  @Test
  fun pairsByACodeAndConnectsAgainByTheKey() {
    assumeTrue(server.exists())
    assumeTrue(runCatching { ProcessBuilder("python3", "-c", "import cryptography").start().waitFor() == 0 }.getOrDefault(false))
    val keys = File.createTempFile("sync-keys", ".json").also { it.delete() }
    val port = 47_200 + (System.nanoTime() % 500).toInt()
    val process = ProcessBuilder("python3", server.path, port.toString(), keys.path).redirectErrorStream(true).start()
    try {
      val output = process.inputStream.bufferedReader()
      val code = output.readLine().substringAfter("code: ").substringBefore(' ')
      output.readLine()
      val me = UUID.randomUUID().toString()
      val secret = SyncCrypto.typedSecret(code.lowercase())!!
      val key = SyncCrypto.pairKey(secret)
      val address = "127.0.0.1:$port"

      val pairing = SyncLink.open(address, me, "Test phone", key, SyncCrypto.pairTag(secret))
      assertEquals("Test desktop", pairing.peerName)
      pairing.close()

      val link = SyncLink.open(address, me, "Test phone", key)
      link.send(JSONObject().put("t", "have").put("v", JSONObject()))
      assertEquals("have", link.receive().getString("t"))
      assertEquals("even", link.receive().getString("t"))
      link.close()

      // A phone the desktop does not know is closed out without a word.
      val stranger = runCatching { SyncLink.open(address, UUID.randomUUID().toString(), "Stranger", ByteArray(32)) }
      assertEquals("unpaired", (stranger.exceptionOrNull() as SyncLink.Refused).why)
    } finally {
      process.destroy()
      keys.delete()
    }
  }
}
