package expo.modules.jukeboxaudio.sync

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import com.journeyapps.barcodescanner.ScanIntentResult
import com.journeyapps.barcodescanner.ScanOptions
import expo.modules.jukeboxaudio.transitions.Together
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.Serializable
import java.util.Base64
import kotlin.concurrent.thread

private const val TAG = "JukeboxSync"

/** The camera's QR reader (ZXing), asked for a code and answering what it read, or null where nothing was. */
internal class ScanQr : AppContextActivityResultContract<ScanQr.Input, String?> {
  class Input(val prompt: String) : Serializable

  override fun createIntent(context: Context, input: Input): Intent =
    ScanOptions()
      .setDesiredBarcodeFormats(ScanOptions.QR_CODE)
      .setPrompt(input.prompt)
      .setBeepEnabled(false)
      .setOrientationLocked(false)
      .createScanIntent(context)

  override fun parseResult(input: Input, resultCode: Int, intent: Intent?): String? =
    if (resultCode != Activity.RESULT_OK) null else ScanIntentResult.parseActivityResult(resultCode, intent).contents
}

/** A pairing or connection that did not happen, with a word the screen turns into a sentence. */
internal class SyncFailed(why: String) : CodedException("ERR_SYNC_$why", why, null)

/**
 * The sync between this phone and a desktop (9 Dec, Kayra; docs/sync-protocol.md):
 * pairing by the desktop's QR or by its code typed by hand, the paired
 * devices, finding a desktop on the network, and one connection at a time
 * whose frames reach JavaScript as events and go out from it. A module of its
 * own, as the player's is past what one method of the JVM may hold.
 */
class JukeboxSyncModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private var scanner: AppContextActivityResultLauncher<ScanQr.Input, String?>? = null
  private var finder: SyncFinder? = null
  @Volatile private var link: SyncLink? = null
  @Volatile private var linkedTo: String? = null

  /** The addresses a QR names, and its secret and the desktop's id and name; null where the text is no pairing QR. */
  private data class Qr(val id: String, val name: String, val addresses: List<String>, val secret: ByteArray)

  private fun readQr(text: String): Qr? = runCatching {
    if (!text.startsWith("jukebox-pair:1?")) return null
    val query = Uri.parse("jukebox://pair?" + text.substringAfter('?'))
    Qr(
      query.getQueryParameter("id") ?: return null,
      query.getQueryParameter("name") ?: "",
      (query.getQueryParameter("a") ?: "").split(',').filter { it.isNotBlank() },
      Base64.getUrlDecoder().decode(query.getQueryParameter("s") ?: return null)
    )
  }.getOrNull()

  /** The link to [id] (or any paired device) opened: the addresses that last worked first, then those found on the network. */
  private fun connect(id: String): SyncLink {
    val device = SyncStore.paired(context).firstOrNull { it.id == id } ?: throw SyncFailed("unpaired")
    val heard = finderFound.filter { it.id == id }.map { it.address }
    var last: SyncLink.Refused? = null
    for (address in (device.addresses + heard).distinct()) {
      try {
        val opened = SyncLink.open(address, SyncStore.deviceId(context), SyncStore.deviceName(context), device.key)
        SyncStore.worked(context, id, address)
        return opened
      } catch (refused: SyncLink.Refused) {
        last = refused
        // Refused by a desktop that answered: no point asking it at another address.
        if (refused.why != "unreachable") break
      }
    }
    throw SyncFailed(last?.why ?: "unreachable")
  }

  @Volatile private var finderFound: List<Found> = emptyList()

  private var hello: SyncHello? = null

  private val files by lazy { SyncFiles(context) }

  override fun definition() = ModuleDefinition {
    Name("JukeboxSync")
    Events("onSyncFrame", "onSyncState", "onSyncFound", "onSyncFile", "onLinkedHeld", "onSyncHello")

    OnCreate {
      // A start held where both devices play (docs/sync-protocol.md §7.4), for the app to set its moment.
      val self = java.lang.ref.WeakReference(this@JukeboxSyncModule)
      Together.onHeld = { held -> self.get()?.sendEvent("onLinkedHeld", held) }
    }

    /*
      Playing together with the computer (see `transitions/Nudge.kt`): where
      the song is as it is heard with the wall clock of that same moment, read
      on the player's own thread, and what is heard moved a few milliseconds
      without a seek. Here and not with the player's own functions, whose
      module is as large as one method may be.
    */
    AsyncFunction("heardAsync") Coroutine { ->
      withContext(Dispatchers.Main) { Together.heard() }
    }

    Function("nudge") { ms: Int -> Together.nudge(ms) }

    // On both devices (§7.4): starts held, and one let go at a moment on this phone's wall clock, or called off.
    Function("setLinked") { on: Boolean -> Together.linked = on }

    Function("releaseAt") { wallMs: Double -> Together.releaseAt(wallMs.toLong()) }

    Function("cancelRelease") { Together.cancelRelease() }

    RegisterActivityContracts {
      scanner = registerForActivityResult(ScanQr())
    }

    OnDestroy {
      scanner = null
      finder?.stop()
      hello?.stop()
      link?.close()
    }

    // This phone as the desktop knows it.
    Function("syncMe") {
      mapOf("id" to SyncStore.deviceId(context), "name" to SyncStore.deviceName(context))
    }

    // The devices this phone is paired with: id, name, the addresses tried and when each last synced.
    Function("syncPaired") {
      SyncStore.paired(context).map { mapOf("id" to it.id, "name" to it.name, "addresses" to it.addresses, "lastSync" to it.lastSync) }
    }

    // The camera's QR reader; what it read, or null where the person backed out.
    AsyncFunction("syncScanAsync") Coroutine { prompt: String ->
      val launcher = scanner ?: return@Coroutine null
      withContext(Dispatchers.Main) { launcher.launch(ScanQr.Input(prompt)) }
    }

    /*
      Paired with a desktop: [text] the QR's text, or a code typed by hand with
      the desktop's [address] beside it. The pairing is the first connection,
      its `ready` proving both hold the key; the key is kept and the
      connection let go. Answers the desktop's id and name.
    */
    AsyncFunction("syncPairAsync") Coroutine { text: String, address: String? ->
      withContext(Dispatchers.IO) {
        val qr = readQr(text.trim())
        val secret = qr?.secret ?: SyncCrypto.typedSecret(text) ?: throw SyncFailed("code")
        val addresses = (listOfNotNull(address?.trim()?.takeIf { it.isNotEmpty() }) + (qr?.addresses ?: emptyList())).distinct()
        if (addresses.isEmpty()) throw SyncFailed("address")
        val key = SyncCrypto.pairKey(secret)
        var last: SyncLink.Refused? = null
        for (where in addresses) {
          try {
            val opened = SyncLink.open(where, SyncStore.deviceId(context), SyncStore.deviceName(context), key, SyncCrypto.pairTag(secret))
            opened.close()
            SyncStore.keep(context, Paired(opened.peerId, opened.peerName.ifBlank { qr?.name ?: "" }, key, listOf(where) + (addresses - where), 0L))
            return@withContext mapOf("id" to opened.peerId, "name" to opened.peerName)
          } catch (refused: SyncLink.Refused) {
            last = refused
            if (refused.why != "unreachable") break
          }
        }
        throw SyncFailed(last?.why ?: "unreachable")
      }
    }

    Function("syncForget") { id: String ->
      if (linkedTo == id) link?.close()
      SyncStore.forget(context, id)
    }

    // An address typed by hand for a paired device, tried first from now on.
    Function("syncAddress") { id: String, address: String ->
      if (SyncLink.split(address.trim()) == null) throw SyncFailed("address")
      SyncStore.worked(context, id, address.trim())
    }

    /*
      Connected to a paired desktop, its frames from now on sent as
      onSyncFrame events until the connection goes, which onSyncState says.
      Answers the address it was reached at.
    */
    AsyncFunction("syncConnectAsync") Coroutine { id: String ->
      withContext(Dispatchers.IO) {
        link?.close()
        val opened = connect(id)
        link = opened
        linkedTo = id
        sendEvent("onSyncState", mapOf("id" to id, "state" to "open"))
        thread(name = "sync-read", isDaemon = true) {
          var why = "closed"
          try {
            while (!opened.closed) {
              val frame = opened.receive()
              // A file's chunks are written here as they come; only how far it has come goes on.
              val file = runCatching { files.take(frame) }.getOrElse { error ->
                Log.w(TAG, "sync: a file's frame could not be kept", error)
                null
              }
              if (file != null) sendEvent("onSyncFile", file + ("id" to id))
              else sendEvent("onSyncFrame", mapOf("id" to id, "json" to frame.toString()))
            }
          } catch (error: Exception) {
            if (!opened.closed) {
              why = "dropped"
              Log.i(TAG, "sync: connection to $id dropped: $error")
            }
          } finally {
            opened.close()
            if (link === opened) {
              link = null
              linkedTo = null
            }
            sendEvent("onSyncState", mapOf("id" to id, "state" to why))
          }
        }
        SyncStore.paired(context).firstOrNull { it.id == id }?.addresses?.firstOrNull()
      }
    }

    // One frame to the connected desktop; false where there is no connection.
    AsyncFunction("syncSendAsync") Coroutine { json: String ->
      withContext(Dispatchers.IO) {
        val open = link ?: return@withContext false
        runCatching { open.send(org.json.JSONObject(json)) }.isSuccess
      }
    }

    Function("syncClose") {
      link?.close()
    }

    /*
      The fingerprint of each of [uris] (docs/sync-protocol.md §4): its size
      and the hash of its last 64 KiB with the tags at the end taken off; null
      for one that cannot be read. What a song is matched by across devices.
    */
    AsyncFunction("syncTailsAsync") Coroutine { uris: List<String> ->
      withContext(Dispatchers.IO) {
        uris.map { uri ->
          runCatching {
            context.contentResolver.openFileDescriptor(Uri.parse(uri), "r")!!.use { file ->
              java.io.FileInputStream(file.fileDescriptor).channel.use { channel ->
                val size = channel.size()
                val tail = Fingerprint.tail(size) { at, count ->
                  val bytes = java.nio.ByteBuffer.allocate(count)
                  var read = 0
                  while (read < count) {
                    val got = channel.read(bytes, at + read)
                    if (got < 0) break
                    read += got
                  }
                  bytes.array().copyOf(read)
                }
                mapOf("size" to size.toDouble(), "tail" to tail)
              }
            }
          }.onFailure { Log.i(TAG, "sync: no fingerprint for $uri: $it") }.getOrNull()
        }
      }
    }

    // A new shared id for a song (docs/sync-protocol.md §4): a UUIDv4.
    Function("syncNewId") {
      java.util.UUID.randomUUID().toString()
    }

    // How much of a file being received is held already, by its sid or hash.
    Function("syncHeld") { key: String -> files.held(key).toDouble() }

    // A file asked of the computer, from where what is held of it ends; false with no link.
    AsyncFunction("syncFetchAsync") Coroutine { field: String, key: String ->
      withContext(Dispatchers.IO) {
        val open = link ?: return@withContext false
        runCatching { open.send(org.json.JSONObject().put("t", "get").put(field, key).put("from", files.held(key))) }.isSuccess
      }
    }

    // A file the computer asked for, sent from [from] on its own thread; the link carries other frames between its chunks.
    Function("syncServe") { field: String, key: String, uri: String, from: Double ->
      val open = link ?: return@Function false
      thread(name = "sync-serve", isDaemon = true) { SyncFiles.serve(context, open, field, key, uri, from.toLong()) }
      true
    }

    // A song received whole put into the library under [folder] as [filename] (§8.1); its id, or null where none was received.
    AsyncFunction("syncPlaceSongAsync") Coroutine { key: String, folder: String, filename: String ->
      withContext(Dispatchers.IO) {
        val file = files.received(key) ?: return@withContext null
        val id = expo.modules.jukeboxaudio.LibraryImport.fromSync(context, file, folder, filename)
        files.forget(key)
        id
      }
    }

    /*
      Each picture's hash (docs/sync-protocol.md §5.2: a cover by the SHA-256
      of its bytes), for the app's own `file://` pictures; null for one that
      cannot be read.
    */
    AsyncFunction("syncPictureHashesAsync") Coroutine { uris: List<String> ->
      withContext(Dispatchers.IO) {
        uris.map { uri ->
          runCatching { context.contentResolver.openInputStream(Uri.parse(uri))!!.use { SyncFiles.sha256Of(it) } }.getOrNull()
        }
      }
    }

    // A picture received whole kept with the app's covers under its hash; its `file://` address, or null where none was received.
    AsyncFunction("syncPlacePictureAsync") Coroutine { hash: String ->
      withContext(Dispatchers.IO) {
        if (hash.length != 64 || !hash.all { it.isDigit() || it in 'a'..'f' }) return@withContext null
        val file = files.received(hash) ?: return@withContext null
        val home = java.io.File(context.filesDir, "album-artwork").apply { mkdirs() }
        val kept = java.io.File(home, "$hash.jpg")
        if (!kept.exists()) file.copyTo(kept, overwrite = true)
        files.forget(hash)
        Uri.fromFile(kept).toString()
      }
    }

    // What was received of a file let go of: a transfer given up.
    Function("syncForgetFile") { key: String -> files.forget(key) }

    // When the last sync with a device ended well.
    Function("syncDone") { id: String, at: Double ->
      SyncStore.synced(context, id, at.toLong())
    }

    // Desktops announcing themselves on the network, as onSyncFound events while on.
    Function("syncFind") { on: Boolean ->
      if (on) {
        val made = finder ?: SyncFinder(context) { found ->
          finderFound = found
          sendEvent("onSyncFound", mapOf("devices" to found.map { mapOf("id" to it.id, "name" to it.name, "address" to it.address) }))
        }.also { finder = it }
        made.start()
      } else finder?.stop()
    }

    // A desktop's "here I am" listened for (§2 `hello`), as onSyncHello events while on: the app in front.
    Function("syncHear") { on: Boolean ->
      if (on) {
        val made = hello ?: SyncHello(context) { id, address ->
          sendEvent("onSyncHello", mapOf("id" to id, "address" to address))
        }.also { hello = it }
        made.start()
      } else hello?.stop()
    }
  }
}
