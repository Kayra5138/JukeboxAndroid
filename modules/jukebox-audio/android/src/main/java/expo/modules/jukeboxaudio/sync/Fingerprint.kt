package expo.modules.jukeboxaudio.sync

import java.security.MessageDigest

/** How much of a file's end its tail is hashed over. */
private const val TAIL = 64 * 1024

/**
 * What finds a song's file again across devices and after the phone's media
 * store is rebuilt (docs/sync-protocol.md §4): its size, and the SHA-256 of
 * the last 64 KiB of its sound. The end and not the start, because a tag
 * editor rewrites the start of a file; and the end with the tags that can sit
 * there taken off first, an ID3v1 block and an APEv2 tag, because a tag
 * editor rewrites those too.
 */
internal object Fingerprint {
  /** Reads [count] bytes of the file from [at]. */
  fun interface Reader {
    fun read(at: Long, count: Int): ByteArray
  }

  /** The tail hash, in lower-case hex, of a file of [size] bytes read by [reader]. */
  fun tail(size: Long, reader: Reader): String {
    var end = size
    // An ID3v1 block: the last 128 bytes, starting "TAG".
    if (end >= 128) {
      val block = reader.read(end - 128, 3)
      if (block.decodeToString() == "TAG") end -= 128
    }
    // An APEv2 tag: a 32-byte footer "APETAGEX" at the end, its size (footer included, header not) little-endian at 12, its flags at 20.
    if (end >= 32) {
      val footer = reader.read(end - 32, 32)
      if (footer.copyOf(8).decodeToString() == "APETAGEX") {
        val tagSize = littleEndian(footer, 12)
        val flags = littleEndian(footer, 20)
        val header = if (flags and (1L shl 31) != 0L) 32 else 0
        val whole = tagSize + header
        if (whole in 32..end) end -= whole
      }
    }
    val from = maxOf(0L, end - TAIL)
    val digest = MessageDigest.getInstance("SHA-256")
    digest.update(reader.read(from, (end - from).toInt()))
    return SyncCrypto.hex(digest.digest())
  }

  private fun littleEndian(bytes: ByteArray, at: Int): Long =
    (0 until 4).fold(0L) { sum, k -> sum or ((bytes[at + k].toLong() and 0xFF) shl (8 * k)) }
}
