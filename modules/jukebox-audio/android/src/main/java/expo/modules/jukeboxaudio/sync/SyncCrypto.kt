package expo.modules.jukeboxaudio.sync

import java.nio.ByteBuffer
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * The keys and the sealed frames of the sync between the phone and the
 * desktop (docs/sync-protocol.md §3, both sides tested against
 * data/sync-vectors.json).
 *
 * A pairing gives a secret, the QR's 32 random bytes or a code typed by hand;
 * the pair key K is drawn from it and kept, the secret never. Each connection
 * draws a key for each way from K and the two sides' fresh nonces, and every
 * frame after the greeting is sealed with ChaCha20-Poly1305 under a counter
 * that is the frame's place in its direction, so that a frame repeated or
 * out of its place does not open and ends the connection.
 */
internal object SyncCrypto {
  /** The alphabet a typed pairing code is written in: Crockford's base32. */
  private const val CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
  private const val CODE_LENGTH = 10

  /** HKDF-SHA256 (RFC 5869): [length] bytes from [ikm], with [salt] (none is as many noughts as the hash) and [info]. */
  fun hkdf(ikm: ByteArray, salt: ByteArray, info: String, length: Int = 32): ByteArray {
    val extract = Mac.getInstance("HmacSHA256")
    extract.init(SecretKeySpec(if (salt.isEmpty()) ByteArray(32) else salt, "HmacSHA256"))
    val prk = extract.doFinal(ikm)
    val expand = Mac.getInstance("HmacSHA256")
    expand.init(SecretKeySpec(prk, "HmacSHA256"))
    val out = ByteArray(length)
    var previous = ByteArray(0)
    var made = 0
    var block = 1
    while (made < length) {
      expand.update(previous)
      expand.update(info.toByteArray(Charsets.UTF_8))
      expand.update(block.toByte())
      previous = expand.doFinal()
      val take = minOf(previous.size, length - made)
      System.arraycopy(previous, 0, out, made, take)
      made += take
      block++
    }
    return out
  }

  fun sha256(bytes: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(bytes)

  /** The key kept for a paired device, from the pairing's secret. */
  fun pairKey(secret: ByteArray): ByteArray = hkdf(secret, ByteArray(0), "jukebox pair v1")

  /** What tells the desktop which of its pending pairings is meant: the first eight bytes of the secret's hash. */
  fun pairTag(secret: ByteArray): String = hex(sha256(secret).copyOf(8))

  /**
   * The secret of a code typed by hand, or null where it is not one: case and
   * the dash and spaces do not matter, O is read as nought and I or L as one.
   */
  fun typedSecret(typed: String): ByteArray? {
    val read = typed.uppercase()
      .filter { it != '-' && !it.isWhitespace() }
      .map { when (it) { 'O' -> '0'; 'I', 'L' -> '1'; else -> it } }
      .joinToString("")
    if (read.length != CODE_LENGTH || read.any { it !in CODE_ALPHABET }) return null
    return read.toByteArray(Charsets.US_ASCII)
  }

  /** The connection's key each way, client to server and server to client, from the pair key and both nonces. */
  fun sessionKeys(pairKey: ByteArray, clientNonce: ByteArray, serverNonce: ByteArray): Pair<ByteArray, ByteArray> {
    val salt = clientNonce + serverNonce
    return hkdf(pairKey, salt, "jukebox c2s v1") to hkdf(pairKey, salt, "jukebox s2c v1")
  }

  /** ChaCha20-Poly1305 as Android names it, or as the JVM does where the tests run. */
  private fun aead(): Cipher = runCatching { Cipher.getInstance("ChaCha20/Poly1305/NoPadding") }
    .getOrElse { Cipher.getInstance("ChaCha20-Poly1305") }

  private fun nonce(counter: Long): ByteArray = ByteBuffer.allocate(12).putInt(0).putLong(counter).array()

  /** Frames one way sealed: each a four-byte length, then the sealed bytes, the length their associated data. */
  class Sealer(private val key: ByteArray) {
    private var counter = 0L

    fun seal(plain: ByteArray): ByteArray {
      val length = ByteBuffer.allocate(4).putInt(plain.size + 16).array()
      val cipher = aead()
      cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "ChaCha20"), IvParameterSpec(nonce(counter++)))
      cipher.updateAAD(length)
      return length + cipher.doFinal(plain)
    }
  }

  /** Frames the other way opened, in their order; one that does not open throws, and ends the connection. */
  class Opener(private val key: ByteArray) {
    private var counter = 0L

    /** [length] the frame's four length bytes, [sealed] the bytes after them. */
    fun open(length: ByteArray, sealed: ByteArray): ByteArray {
      val cipher = aead()
      cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "ChaCha20"), IvParameterSpec(nonce(counter++)))
      cipher.updateAAD(length)
      return cipher.doFinal(sealed)
    }
  }

  fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it.toInt() and 0xFF) }
}
