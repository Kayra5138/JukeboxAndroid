/**
 * What the phone said went wrong, in the user's own words, where it said
 * something meant for them; null where it did not.
 *
 * The native side throws `Told` for a failure worth telling the user, its
 * message already in the app's language ("That file is not a Jukebox
 * backup."). But it reaches here wrapped as Expo hands every rejection
 * over: `Call to function 'JukeboxAudio.openBackupAsync' has been rejected.
 * → Caused by: expo.modules.jukeboxaudio.Told: That file is not …`, and
 * shown as it came, that was code on the user's screen (2 Dec, Kayra). Any
 * other failure of the phone's is a programmer's sentence in English, and is
 * no more the user's to read than the wrapping: null, and the caller says
 * what it would have.
 */
export function phoneSaid(error: unknown): string | null {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : null;
  if (!message) return null;
  const told = /Caused by: [\w.$]*\.Told: ([\s\S]+)$/.exec(message);
  return told?.[1]?.trim() || null;
}
