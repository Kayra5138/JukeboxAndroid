package expo.modules.jukeboxaudio

import android.content.Context
import android.content.Intent
import android.content.pm.verify.domain.DomainVerificationManager
import android.content.pm.verify.domain.DomainVerificationUserState
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * Whether YouTube Music's and Spotify's song links, tapped, come to the app
 * (`src/lib/share/foreign.ts`, 4 Dec, Kayra). They are not the app's own
 * addresses, so from Android 12 the phone sends them to it only once
 * somebody has added them under the app's "Open by default"; this says
 * whether that has been done, and takes them to that screen.
 */
internal object ForeignLinks {
  /** The addresses the app asks for: see `withForeignSongs` in `app.plugin.js`. */
  val HOSTS = listOf("music.youtube.com", "open.spotify.com")

  /** Each address, and whether it comes to the app; null before Android 12, where the phone asks at the tap instead. */
  fun state(context: Context): Map<String, Boolean>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
    val manager = context.getSystemService(DomainVerificationManager::class.java) ?: return null
    val states = runCatching { manager.getDomainVerificationUserState(context.packageName)?.hostToStateMap }.getOrNull()
      ?: return null
    return HOSTS.associateWith { host ->
      val now = states[host]
      now == DomainVerificationUserState.DOMAIN_STATE_SELECTED || now == DomainVerificationUserState.DOMAIN_STATE_VERIFIED
    }
  }

  /** The app's "Open by default" screen, or its page of settings before Android 12. Answers whether it was opened. */
  fun openSettings(context: Context): Boolean {
    val address = Uri.parse("package:${context.packageName}")
    val intent =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Intent(Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, address)
      else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, address)
    if (context !is android.app.Activity) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return runCatching { context.startActivity(intent) }.isSuccess
  }
}
