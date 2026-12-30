package expo.modules.jukeboxaudio.sync

import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File
import java.util.Base64

/** The phone's side of the sync against the vectors both apps are tested against (data/sync-vectors.json, made by the desktop's session). */
class SyncVectorsTest {
  private val vectors = JSONObject(File("../../../data/sync-vectors.json").readText())
  private val crypto = vectors.getJSONObject("crypto")

  private fun b64(text: String) = Base64.getUrlDecoder().decode(text)
  private fun unhex(text: String) = ByteArray(text.length / 2) { text.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

  @Test
  fun aFullCounterMovesTheClockOnAMillisecond() {
    assertEquals(Hlc(1006, 0), Hlc(1005, Hlc.MAX_COUNTER).tick(1005))
    assertEquals(null, Hlc.parse("1005.65536"))
  }

  @Test
  fun drawsThePairKeyAndTagFromTheQrSecret() {
    val secret = b64(crypto.getString("secret_b64"))
    assertEquals(crypto.getString("K_hex"), SyncCrypto.hex(SyncCrypto.pairKey(secret)))
    assertEquals(crypto.getString("pair_tag"), SyncCrypto.pairTag(secret))
  }

  @Test
  fun readsATypedCodeHoweverItIsTyped() {
    val typed = crypto.getJSONObject("typed")
    val ascii = typed.getString("secret_ascii").toByteArray(Charsets.US_ASCII)
    val forms = typed.getJSONArray("typed_as")
    for (at in 0 until forms.length()) assertArrayEquals(ascii, SyncCrypto.typedSecret(forms.getString(at)))
    assertArrayEquals(ascii, SyncCrypto.typedSecret(typed.getString("shown")))
    assertEquals(typed.getString("K_hex"), SyncCrypto.hex(SyncCrypto.pairKey(ascii)))
    assertEquals(typed.getString("pair_tag"), SyncCrypto.pairTag(ascii))
    val alike = typed.getJSONObject("read_alike")
    for (shown in alike.keys()) assertEquals(alike.getString(shown), SyncCrypto.typedSecret(shown)!!.decodeToString())
    assertNull(SyncCrypto.typedSecret("7K3QX-M9P2"))
  }

  @Test
  fun sealsAndOpensTheFramesEachWay() {
    val pairKey = unhex(crypto.getString("K_hex"))
    val (cs, sc) = SyncCrypto.sessionKeys(pairKey, b64(crypto.getString("n_client_b64")), b64(crypto.getString("n_server_b64")))
    assertEquals(crypto.getString("k_cs_hex"), SyncCrypto.hex(cs))
    assertEquals(crypto.getString("k_sc_hex"), SyncCrypto.hex(sc))
    for ((name, key) in listOf("frames_cs" to cs, "frames_sc" to sc)) {
      val frames = crypto.getJSONArray(name)
      val sealer = SyncCrypto.Sealer(key)
      val opener = SyncCrypto.Opener(key)
      for (at in 0 until frames.length()) {
        val frame = frames.getJSONObject(at)
        val plain = frame.getString("plain").toByteArray(Charsets.UTF_8)
        val expected = unhex(frame.getString("frame_hex"))
        assertEquals(frame.getString("frame_hex"), SyncCrypto.hex(sealer.seal(plain)))
        assertArrayEquals(plain, opener.open(expected.copyOf(4), expected.copyOfRange(4, expected.size)))
      }
    }
  }

  @Test
  fun ordersChangesByTheHybridClock() {
    val cases = vectors.getJSONArray("hlc")
    for (at in 0 until cases.length()) {
      val case = cases.getJSONObject(at)
      val last = Hlc.parse(case.getString("last"))!!
      if (case.has("now")) assertEquals(case.getString("local"), last.tick(case.getLong("now")).toString())
      else assertEquals(case.getString("after"), last.seen(Hlc.parse(case.getString("seen"))!!).toString())
    }
  }

  @Test
  fun hashesTheSoundAtAFilesEndWithoutItsTags() {
    val prints = vectors.getJSONObject("fingerprint")
    val body = ByteArray(200_000) { ((it * 7 + 3) % 256).toByte() }
    for (name in listOf("body", "with_id3v1", "with_apev2_and_header", "with_apev2_then_id3v1")) {
      val print = prints.getJSONObject(name)
      val appended = if (print.has("appended_hex")) unhex(print.getString("appended_hex")) else ByteArray(0)
      val file = body + appended
      assertEquals(print.getLong("size"), file.size.toLong())
      assertEquals(name, print.getString("tail"), Fingerprint.tail(file.size.toLong()) { from, count -> file.copyOfRange(from.toInt(), from.toInt() + count) })
    }
    val short = prints.getJSONObject("shorter_than_64k")
    val small = ByteArray(short.getInt("size")) { ((it * 7 + 3) % 256).toByte() }
    assertEquals(short.getString("tail"), Fingerprint.tail(small.size.toLong()) { from, count -> small.copyOfRange(from.toInt(), from.toInt() + count) })
  }
}
