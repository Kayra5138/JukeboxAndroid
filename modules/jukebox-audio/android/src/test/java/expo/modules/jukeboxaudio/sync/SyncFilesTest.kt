package expo.modules.jukeboxaudio.sync

import org.junit.Assert.assertArrayEquals
import org.junit.Test
import java.util.Base64

class SyncFilesTest {
  /** A chunk reads the same whichever alphabet of base64 the other side wrote it in, padded or not. */
  @Test
  fun readsBothAlphabetsOfBase64() {
    val bytes = ByteArray(256) { it.toByte() }
    assertArrayEquals(bytes, SyncFiles.decode(Base64.getEncoder().encodeToString(bytes)))
    assertArrayEquals(bytes, SyncFiles.decode(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)))
    assertArrayEquals(bytes.copyOf(5), SyncFiles.decode(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes.copyOf(5))))
  }
}
