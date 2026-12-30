// The tasks run with the app closed, defined before anything else: a task the phone wakes the app for with no screen
// is looked for at once, and one not defined by then is taken away. The screens are not read in such a run.
import './src/lib/support/watchFirst';
// Their waits kept with no screen to drive a timer.
import './src/lib/metadata/waits';
import './src/lib/discover/background';
import './src/lib/podcasts/background';
import './src/lib/backup/background';
import './src/lib/sync/background';
import 'expo-router/entry';
