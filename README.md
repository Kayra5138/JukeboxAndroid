# Jukebox

A music player for Android that plays the files already on your phone.

No account needed, no server, no ads, no tracking. Your library, your listening
history and your stats stay on the device. It is free software
(GPL-3.0-or-later), and it comes with a rhythm game built out of your own songs,
because why not. [Jukebox for the computer](https://github.com/Kayra5138/JukeboxDesktop)
is its other half: the two can be kept in step over your home network.

<p>
  <img src="docs/screenshots/player.jpg" width="16%" alt="The player, a record with the cover for its label, with what is up next under it">
  <img src="docs/screenshots/library.jpg" width="16%" alt="The library's tracks under shelves of covers, in a theme of glass">
  <img src="docs/screenshots/artists.jpg" width="16%" alt="The artists as a map, those alike standing near each other">
  <img src="docs/screenshots/tapes.jpg" width="16%" alt="Tapes on a bookcase: a book part way through, a show with new episodes">
  <img src="docs/screenshots/lists.jpg" width="16%" alt="The lists made from your listening">
  <img src="docs/screenshots/stats.jpg" width="16%" alt="Stats for the year, with the year before beside each figure">
</p>
<p>
  <img src="docs/screenshots/lyrics.jpg" width="16%" alt="The lyrics following the song in the player">
  <img src="docs/screenshots/trim.jpg" width="16%" alt="Trimming a song: its start moved in, on the whole song and close up">
  <img src="docs/screenshots/recap.jpg" width="16%" alt="A card of the year's recap: the top artists on a podium">
  <img src="docs/screenshots/discover.jpg" width="16%" alt="Discover: songs you do not have, each with the reason it is there">
  <img src="docs/screenshots/themes.jpg" width="16%" alt="Some of the themes: glass, flat and special">
  <img src="docs/screenshots/tiles.gif" width="16%" alt="Piano tiles, played to one of your own songs">
</p>
<p>
  <img src="docs/screenshots/rack.jpg" width="49%" alt="Albums as a rack of records, with the phone on its side">
  <img src="docs/screenshots/dj.jpg" width="49%" alt="The DJ deck: two records, their waveforms one over the other, and the mixer between them">
</p>

## Install

Jukebox is not on Google Play. It runs on Android 10 or newer, on a 64-bit ARM
phone, which is nearly every phone made in the last several years.

**With Obtainium**, which installs an app from its releases and tells you when
there is a newer one:

1. Install [Obtainium](https://obtainium.imranr.dev/).
2. In Obtainium, choose *Add app* and paste this address:

   ```
   https://github.com/Kayra5138/JukeboxAndroid
   ```

3. Press *Add*, then *Install*.

A newer release shows up in Obtainium by itself from then on, and installs over
the one you have with your library, lists and history as they were.

If Obtainium is already on the phone you are reading this on,
[this link adds Jukebox in one tap][obtainium]. It goes through Obtainium's
own redirect page, which is not Jukebox's and carries that site's analytics;
the three steps above reach the same place without it.

**By hand**: download the `.apk` from the
[latest release](https://github.com/Kayra5138/JukeboxAndroid/releases/latest)
and open it. Android asks once whether your browser or file manager may
install apps. To update, do the same with a newer release.

Every release is signed with the same key, so one installs over another
whichever way it was fetched. A copy you built yourself is signed with your
own key and will not: uninstall first if you switch (see [Building](#building)).

**On Samsung and some other phones**, the battery saver can freeze an app it
thinks is idle, and a player paused for a moment by another app's sound (a
video starting in a feed, say) looks idle to it. Jukebox notices when playback
comes back silent and starts the sound again within a couple of seconds, but
for music that never stops in the background, put Jukebox under *Settings →
Battery → Background usage limits → Never sleeping apps* (on other phones:
*Apps → Jukebox → Battery → Unrestricted*).

[obtainium]: https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22Kayra5138.Jukebox%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2FKayra5138%2FJukeboxAndroid%22%2C%22author%22%3A%22Kayra5138%22%2C%22name%22%3A%22Jukebox%22%7D

## Features

### Library and playback

- Pick a folder in Settings and Jukebox plays everything under it, subfolders
  included. Out of the box that is its own folder, `Music/Jukebox`, where its
  downloads go too, so what other apps keep in `Music` stays out; the first
  start (and the first start after updating) asks once whether to read all of
  `Music` instead, with how many songs each holds.
- Leave folders out (voice notes, call recordings, ringtones) and hide files
  shorter than 10, 30 or 60 seconds. Nothing is deleted, and a folder switched
  back on comes back with its history.
- **Set aside** what you do not want in the general mix: a song, an album, an
  artist, a list, a folder or a tag. It is kept out of Tracks, out of shuffling
  everything (on the phone, the widget and in the car) and out of the songs
  picked to keep the music going, and stays on its album, under its artist and
  folder, in your lists and in search, playing when you play any of those.
  Nothing is deleted; Settings → Library lists what is set aside and brings it
  back.
- Browse by track or by album. Sort by name, date added or most played, and
  search as you type.
- **The albums with their songs under them**, one record after another. A
  record's arrow folds it, and holding the arrow, or the line at the head of
  the list, folds or opens them all. On its side, the phone shows each open
  record's cover large with the songs beside it.
- Or by artist, where a song by two artists is under both, or by the folders
  the files are kept in. Settings chooses which of the five views are offered
  (the fifth is [Tapes](#tapes)), and each keeps its own sort order.
- **The folders as a tree**, from the view button: every folder on one page,
  each opened where it stands.
- **The artists as a map**, from the view button beside the library's tabs: a circle for
  each, as big as their songs are many and with their picture, a line to
  everyone they share a song with, and the genres gathered each in a colour of
  its own. Drag it, pinch it nearer or further, double-tap to come in; tap an
  artist for their lines and a card with their page, a shuffle of them and the
  artists they share songs with. Typing a name dims everybody else and goes to
  them. The lasso at its top right draws round some of it, and the artists
  inside are shuffled together. Hold an artist still for a moment to pick
  them up and put them somewhere else, their lines with them; they stay
  there, beside their genre, and a button at the map's top left puts
  everybody moved by hand back. It is laid out once and kept: songs added later find
  their artists a place without moving anybody else.
- **Pinch any list into a wall of covers**: tracks, albums, artists, folders
  and the songs of a list or an artist, three to a row with their names, then
  five, eight, thirteen and twenty-one, under big letters or months as the
  list is sorted; pinch
  back out to the list. Each list remembers how far it was pinched.
- **A scroll bar to take hold of** comes up on the right of every long list as
  you scroll it; drag it and the letter, month or count of where you are shows
  beside your finger, with the cover there.
- **Shelves over Tracks**, from the view button beside the library's tabs,
  whose picture says how the view looks now: rows of
  covers for what came in last, what you play around this hour, what has
  been on repeat this month, what you have not heard in a while, what you
  have never played and your biggest genres, each played from where you tap
  it, with the whole list under them.
- Swipe a track right to play it next, left to add it to the end of the queue.
- Long-press a track for the full menu: play next, add to queue, go to album,
  add to a list, share, trim, piano tiles, the DJ deck, view & edit details,
  delete from the phone. The same menu opens on an album, artist, folder or list page
  and in the queue.
- Select several tracks at once to queue them, add them to a list, tag them,
  write their details into the files or delete them. In the album, artist and
  folder views a tick takes the whole group, and shows a dash when only part
  of it is chosen.
- **More…** on a selection, here and on the Tags screen, offers every edit a
  single track has, for all of them at once: look up details, covers only or
  lyrics; edit artist, album artist, album and year together (an empty box
  leaves each track as it is, a tick under it clears it on all); add or remove
  a tag; choose one cover; write to files; reset; delete.
- **Copies of the same song** are found: files whose names or tags say the
  same song and whose lengths agree to two seconds, however each is named —
  `Ellie Goulding - Burn (Official Video)` from a computer beside a tagged
  `Burn` — and the same audio to the frame under two names. A version in
  brackets (`(acoustic)`, `(demo)`, a remix) is another song, and so is the
  same name by another singer. A screen lists them with the copy to keep
  suggested (most listens first), moves each copy's history to it, and
  deletes the rest with one confirmation from Android. Search results and
  playlist imports know a song is in the library by the same rule.
- **Free up space**, in Settings → Storage, lists songs that could go, in
  groups with the room each would free: copies of the same song, songs skipped
  early on far more than heard (a skip in the first seconds, or once most of
  the song was heard, is not counted against it), songs never played in six
  months on the phone, songs not played for six months, and the largest files.
  Each says why it is there and which lists it is in. Tick some and delete them
  with one confirmation from Android; a copy's history moves to the copy kept
  first. Tapes are never listed.
- **Delete unplayed downloads**, on the same screen and off unless turned on,
  deletes songs the app downloaded itself once nobody has listened to them
  for the months you choose, looking once a day. Never the song playing, a
  tape, or a file that came any other way, and songs in Favorites or other
  lists only if you say so.
- Search finds the tracks no artist was named for by "Unknown artist", to
  select and fix them at once.
- At the foot of a library search, **Search YouTube** takes the same words to
  the Search tab and searches for them there.
- Albums, lists, artists and folders open with **Play**, **Shuffle** and
  **Add to queue** side by side.
- **The shuffle button over the tracks plays what you choose**: everything (as
  it always did), Favorites, any list or smart list, or one of the lists made
  from your listening, under Settings → Library. Hold it and a list of them
  opens under your finger: slide to one and let go to shuffle it just once, or
  let go without moving to tap one, with *Change what the button plays…* at the
  foot. It says the name of what it plays, words of your own, or nothing beside
  its icon. The widget and the car shuffle the same.
- In the player, the artist's name and the album under the title open that
  artist and that record, as they do on a record's page, in menus and on the
  rack; a song's own row is for the song, and its names there are words only.
  A name leading from one artist or record page to another opens it in place
  of the one you were on, and Back goes back through them in turn; the name
  of the page you are on does nothing.
- **What stands where the cover is** in the player, under Settings → Player →
  Player look, or from the settings button in the player itself: the cover, or
  a record with the cover for its label, turning while it plays, with a tonearm
  over it if you like, its needle going in as the song goes on; for tapes, a
  cassette whose tape winds from one reel to the other as the part goes on.
- **Something moving with the music** round it, if you like, in time with
  what you hear, through headphones as well: a spectrum, bars of how loud each
  pitch is rising from the foot of the cover or standing out round the label
  of a record; ripples going out from its edge on each beat; the cover
  breathing with the music, a glow behind it, or jumping on each beat; an
  oscilloscope, the line of the sound itself; a spectrogram, the last
  few seconds of every pitch flowing past, wound round a record; sparks thrown
  across the player on each beat; or clouds of the cover's own colours behind
  the whole player. No
  recording permission: the app reads the music it is playing. It draws only
  while the music plays and the player is open.
- A queue you can reorder, shorten and jump around in.
- **Trim a song**: take off a long intro or a silent end, from the song's menu.
  You choose by ear: hold an end and move it, and you hear the song where it
  stands; or play it and press where it should start or end. **Find the
  silence** takes off what is silent at either end. The file is never changed,
  only where it is played from and to, and **Reset** gives the whole song back.
  Crossfade meets it where it now starts and ends, and lyrics stay in time.
- **What a tap plays** is yours to choose: the rest of the list (as it always
  was), the rest of it shuffled, similar songs, or only that song. On Tracks
  and in search results, and on albums and lists too if you say so. Similar
  songs are a batch picked at once from your library, Discover or both, as
  you set; after them the queue goes on as **Keep playing similar songs**
  says. Where too little is known about a song (no tags, no artist even in its
  file name) the batch is filled from your library at random, and says so.
  Any song's menu has **Play with similar songs** and **Play only this** for
  once.
- **Keep playing similar songs** when the queue runs out, from your library,
  new songs from Discover, or both mixed (off unless you choose). They are
  added a few songs early, so crossfade and the lock screen work as for any
  queue, under a heading of their own that one tap clears; what you add goes
  above them.
- **The mini player is yours to arrange**, under Settings → Mini player: how
  far the song is as a line or a fill, what stands under the name, a square,
  round or turning cover, up to four buttons, what a swipe does (another song,
  a place in the song, the volume) and what holding it opens. It can wear the
  cover's colour, and be laid out for the left hand.
- A button on the player puts the playing song into a list in two taps.
- Repeat off, one or all.
- Jump back and forward by 5, 10, 15, 30 or 60 seconds (your pick).
- Speed and pitch sliders that work independently: slow a song down without
  dropping its pitch, or shift the pitch in semitones at normal speed.
- A sleep timer: 15 to 90 minutes or a number you type, or "at the end of
  this track". It can let the current track finish, the last half minute
  fades out, and it runs in the playback service, so it works with the app
  closed and the screen off. Still awake as it ends? Shake the phone in the
  last three minutes for ten more, screen off or not; a short buzz says it
  worked (can be switched off; the motion sensor is only read in those three
  minutes, while music plays).
- Deleting a track goes through Android's own confirmation, and so does
  writing details into a file, so the app never needs standing write access to
  your storage.

### A shuffle that feels random

- A fair shuffle puts three songs by the same artist in a row more often than
  you would expect, and it feels broken when it does.
- Jukebox shuffles each artist's tracks, then deals them out evenly across the
  queue. Two songs by one artist landing together stops being a matter of luck.
- 3,000 tracks shuffle in under a millisecond.

### Sound

- Equalizer: the app's own, the same on every phone. Up to twelve bands, each
  a peak or a shelf with its own frequency, gain and Q, a curve that shows what
  they add up to, a preamp that makes room for the boosts, and presets you can
  keep. Imports AutoEQ's headphone corrections (`ParametricEQ.txt`), pasted or
  from a file. Plus the phone's bass boost, surround and loudness.
- Real crossfade, up to eight seconds. The next song is mixed into the end of
  the one playing sample by sample, on the same output, so there is no gap, no
  jump and no change of speed where they meet. A skip, a pause and a seek have
  fades of their own, each with its own length.
- Stereo effects: width, balance, channel swap, headphone crossfeed, slow
  rotation ("8D"), reverb and a preamp.
- One-tap presets: Mono, Wide, Headphones, 8D, Karaoke-ish, Nightcore, Slowed +
  reverb.
- Voice effects: Robot, Vintage, Swirl, Chipmunk, More chipmunk.
- Presets and voices are one tap away in the player's own settings card. The
  fine-tuning sliders live on their own screen.
- Even loudness (ReplayGain): a switch in Settings brings every track to
  -18 LUFS. A file's own ReplayGain or R128 tags are used where it has them;
  anything else, downloads included, is measured on the phone once (EBU R 128)
  and remembered. An album played in order keeps one gain. Nothing is turned up
  past a decibel under clipping.

### DJ deck

Long-press a song and choose **DJ deck**: two decks side by side, on a screen
held sideways and in the app's own theme.

- **Two records to put your hands on.** Each turns under your finger, with the
  sound following it, and can be pushed on or held back. Both waveforms run one
  over the other, so the beats can be lined up by eye.
- **Tempo and key are found on the phone**, for a song as it is loaded and for
  the rest of the library while the decks are open. A tempo read wrong is put right by halving,
  doubling, typing or tapping along; the beat grid can be moved by hand.
- **Sync** brings one deck to the other's beat. Key lock keeps a song in its
  key as its tempo changes, the tempo faders reach 8, 16 or 50 per cent, and
  *Tempo blend* takes the tempo across with the crossfader.
- **Hot cues and loops**, kept on the beat by Quantize. Hold and draw on the
  song's strip for a loop of your own.
- **A mixer**: a crossfader, and volume, bass, mid and filter for each deck.
- **Effects to play with a finger**: echo, flanger, ping pong, phaser, reverb,
  slicer, brake and reverse.
- **Choosing what comes next**: songs sorted by tempo, those that go with a
  deck, those in a matching key, suggestions, a crate to put songs by in, and
  what this set has played already.
- **Record the mix** keeps everything heard from that moment as a sound file in
  `Music/DJ mixes`.

### Lyrics

<p align="center">
  <img src="docs/screenshots/lyrics-translation.gif" width="300" alt="Lyrics following a German song, then translated line by line on the phone">
</p>

- Read from the song itself first: lyrics kept in the file's tags (ID3,
  Vorbis/FLAC, MP4, APE; timed or plain), or a `.lrc` of the same name beside
  it. Android shows an app only audio files, so `.lrc` files are read from
  folders you grant once in Settings → Player. Nothing local is sent anywhere.
- Otherwise fetched from LRCLIB, synced line by line when a timed version
  exists. Each set of lyrics says where it came from.
- On-device translation with Bergamot, the engine behind Firefox Translations.
  Models come from Mozilla. No account, no key.
- A song in two languages is translated as two: a Japanese song with an
  English hook has each part put through its own model, and the lines already
  in your language are left alone.
- Romanised Japanese cannot be translated as it stands, so the same song's
  words in the original writing are looked for on LRCLIB and translated
  instead, line against line.
- Translations are into English unless Settings says another language. Any
  other goes through English and needs a second model.
- Fix things by hand on the Lyrics tab. One search looks in the song's file,
  a `.lrc` beside it and the catalogue, with results as long as the song
  first. One box holds the words: fix a line where it stands, or empty it with
  the cross and paste your own. Saved empty, the lyrics stay gone until you
  ask for them back. Timing moves in quarter-second steps.

### Tags and metadata

- One lookup against MusicBrainz and iTunes fills in artist, album, year, cover
  and track number for files that came without them.
- Tracks get an ordered list of tags instead of a single genre.
- Tags are filtered against MusicBrainz's genre vocabulary (2,188 entries,
  bundled), so `seen live` never shows up in your stats.
- Songs with more than one artist are found too. `Eminem, Rihanna`,
  `Eminem feat. Rihanna` and a guest left in the title are searched name by
  name.
- What a video's title says about the upload is left out of every search:
  `(Official Video)`, `(Explicit)`, `【MV】`, `- Official Audio`, `| Lyrics`, a
  bare `Official Music Video` at the end, and the same in French, Spanish,
  Italian, German and Turkish. `(Official Live Video)` is still searched as
  the live recording. Square brackets count as round ones (`[Official Video]`),
  and so do Japanese ones: `［MV］`, `「…」`, `＜…＞`, subtitle notes such as
  `(English Subtitles)` and Japanese notes such as `【公式】`.
- **Japanese, Chinese and Korean songs are found more often.** A video title
  like `【MV】Title / Artist`, `Artist「Title」` or one that gives a name in
  two writings (`夜に駆ける (Yoru ni Kakeru)`) is read several ways, and each
  reading is tried in turn. iTunes is also asked in the Japanese store. When
  MusicBrainz knows the artist but not the name, the song can still be
  matched by its length, if only one recording of that artist is that long.
  A live, remix or instrumental version is never taken for the original.
- **Names in other writings.** Where a lookup finds a song's name both in Latin
  letters and in its own writing, Settings → Language chooses which the library
  shows: Latin letters (the default) or the original. Songs looked up before
  this fill in when they are looked up again (select them, then More… → Look up
  details).
- Emoji that Android's scanner turned into question marks in a title, artist
  or album are put back from the file's own name.
- Everything is editable, and a later lookup never overwrites what you typed.
- **A cover is looked for once an album, and the album wears it.** A track
  that needs one takes the cover another track of its album already has,
  without asking anybody, whenever a cover arrives: a lookup, one chosen by
  hand, a new download joining the album, or the picture inside one of its
  files. Only to fill a gap, never over a cover you chose, and never back
  onto one you took off. An album shows the cover most of its tracks wear,
  so an empty first track no longer leaves the whole record blank.
- **Look up this album**, from an album's page or menu, finds the release on
  MusicBrainz once and matches its track list to your files, with one cover
  search for the record: a dozen tracks in about five requests. **Choose album
  cover** puts one picture on every track.
- **Album artist.** Read from the files, filled in by lookups, editable and
  written back. Two records of one name by different artists are two albums;
  a guest on one track, or a compilation ("Various Artists"), stays one.
- **Look up missing** on the Tags screen asks MusicBrainz and Apple side by
  side, each at its own polite pace, and fills the rows in as answers arrive.
  A track with nothing missing costs nothing. If one service cannot be reached
  the other finishes and the screen says which was given up on.
- **Lookups go on behind the screen.** A run over details, covers or lyrics
  keeps going with the app in the background or the phone locked, with a
  notification that shows how far it has got and has its own Stop.
- **View & edit details** is one page with three tabs: General, Tags, Lyrics.
- General edits title, artist, album artist, album, year, track and disc
  number, and the cover, which you can pick from your gallery.
- Each tab has its own **Look up**. In General and Tags it only fills the form
  in: nothing is kept until you press Save.
- `Rock` and `rock` are the same tag.
- All of this is kept in the app and your files are left as they are, unless
  you press **Write to file**: on the General tab for one song, or **Write to
  files** in the Library's selection for many, or switch on one of the two
  settings under Settings → Library → In the files (both off unless you do):
  - **Write what I save into the file**: Save on a song's details, and the
    bulk edits, covers and tags, write into the files as well.
  - **Write what lookups find into the file**: a song a lookup matched and you
    have not edited is written too. Jukebox's own downloads at once, even in
    the background; other files wait and are asked about together, once, the
    next time the app is open. A song that is playing waits for the next time.
- Write to file puts what the app shows into the file: title, artist, album
  artist, album, year, track and disc number, the first tag as the genre, and a cover saved in
  the app. MP3 (ID3v2) and FLAC only, on Android 11 or newer. Android asks
  before anything is changed, and lyrics are not written.
- The file itself is not worked on. A copy is tagged with TagLib and read back,
  its sound is compared byte for byte with the original's, and only then is it
  written over the original. A failure before that leaves the file untouched.
- A v2.3 tag stays v2.3, for the car stereos that read nothing newer. Other
  tags, comments, ReplayGain and extra pictures in the file are kept.

### Lists and albums

- **Favorites**, a list that is always there, newest first. The heart on the
  player puts the song playing in it and takes it out again, and so does the
  heart beside the song's name in its menu; songs chosen together go in from
  *Add to list*, where it comes first. It can be renamed and emptied but not
  deleted. One switch in Settings → Lists hides the list, the heart and the
  heart in the menu together; what is in it waits.
- Lists ordered by hand, with a cover of your choice: a grid of four, one
  track's cover, or a picture from your phone. Pin the ones you use most, copy
  one, merge several, or make one out of the queue; the lists themselves sort
  by when they were played or made, by name, size or length, or by hand.
- Make a list from a tag in two ways. A *following* list always mirrors the
  tag. A *copy* is yours to rearrange.
- **Smart lists** are made of rules: tag, artist, album artist, album, genre,
  title, year, when a song was added, how often it was played or skipped,
  when it was last played, and how long it is. A song has to meet every rule,
  or any one of them, and a list can keep only so many songs, in random order
  or by plays, by date added or by title. Its songs are worked out each time
  it is opened, so it follows the library and your listening; the editor
  counts the matches as you write the rules.
- **M3U in and out.** Bring in playlists from another player or a computer
  (`.m3u`, `.m3u8`; Windows paths, `file://` addresses and old Turkish,
  Western and Cyrillic encodings included), matched to your files by path, by
  file name or by the artist and title the file names. Write one list, or all
  of them into a folder, as `.m3u8` with the phone's paths or paths a computer
  can follow. A list holds each song once, so repeats in a file are folded.
- **Spotify playlists in.** The same *Import playlists…* takes the zip of
  your account data from Spotify's privacy page, or the `Playlist1.json` and
  `YourLibrary.json` taken out of it: each playlist becomes a list, and the
  songs you liked come in as one called *Liked Songs*. A screen first shows
  every playlist with how many of its songs are in your library, to tick the
  ones you want. Songs are matched by artist and title, as listens are
  (below); podcast episodes are left out, and only those two files are read
  out of the zip. Spotify keeps its own way in closed to apps like this one,
  so the download is the way.
- **Apple Music playlists in**, the same way: the text or XML file the Music
  app on a Mac or in Windows writes out (*File › Library › Export Playlist*,
  or *Export Library* for all of them, each then ticked or not), or the CSV
  a service such as TuneMyMusic or Soundiiz makes of them, which is the way
  from an iPhone. Matched by artist and title; the library itself, its
  kinds, folders and podcasts are left out.
- Suggestions for what else belongs in a list, based on its tags. Rare tags
  weigh more than common ones.
- Nineteen lists that make themselves out of your library and your listening:
  Most played, Recently played, New this month, Never played, Forgotten,
  Skipped most, Around this hour, Mornings, Evenings, Nights, Weekends,
  Recently added, Downloaded, A year ago, This year, Not lately, Never skipped,
  Heard once, and Loved, rarely played.
- A list keeps a song whose file is not in the library just now (the folder
  narrowed, a card out) and says how many are away. Only erasing the file
  takes it off.
- Albums are assembled from your tags. In landscape you can flick through them
  as a rack of sleeves instead of a list: it follows your finger, glides on
  when you let go and slows onto a record without overshooting, and the one
  in front opens into the record's full list and closes back to where the
  rack was. The rack starts out in the order of the colours of the covers, a
  rainbow from red to violet with the black, grey and white ones after; the
  sort button also puts it by name, date added or last played. Pinch it to
  see every record at once from far off, and tap one to be back in front of
  it. The view button beside the tabs turns the rack on and off; upright, the
  record's name is under the rack as it is sideways.
- Sideways, an album or a list opens in two columns: its cover, name and
  buttons down the left and its tracks the whole height of the right, beside
  the tabs, whether from the rack, from the list of albums or turned sideways
  while open. The player keeps its cover, title and controls in one column
  and its other buttons down a column beside them, so the cover has the
  height.
- **Find the rest of this album.** Hold an album, or open it, and the app
  lists the whole record: what you have, and what is missing, ticked. One
  button fetches the missing tracks, and each lands in the album in its
  place, with the album's cover. The track list comes from MusicBrainz, which
  picks the pressing that best covers what you already have, so a record of
  twelve is not said to be missing the nine extras of a box set. Where
  MusicBrainz has no answer the album is looked for on YouTube, and taken
  only when it can be shown to be the same record. Either source can be
  switched to by hand.
- The same screen puts the tracks you already have in the record's order,
  where they had no number or the wrong one, and offers to undo it.

### Stats and recap

- Every listen past 30 seconds is recorded. So is every skip.
- Stats by day, week, month, year or all time, compared with the period before.
- Each of those read three ways: yesterday, today or the last 24 hours; last
  week, this week or the last 7 days; and so for a month and a year.
- A chart you can scrub, with the top tracks, artists and genres behind it.
- A song by two artists counts for both. `Eminem, Rihanna` is never an artist
  of its own, and `Earth, Wind & Fire` is never three.
- **A recap** of any period, on a page of its own in Stats: cards drawn as
  posters, to save or share, the shape of an Instagram story (or a post at
  four by five, or a square) with its top and foot kept clear. The time
  listened, the top songs with the first as a poster, the artists on a
  podium, the genres in a golden rectangle, the hours as a record, the
  figures, and on switches of their own the first and last song, the song
  played most in one day, the artists heard for the first time, the album of
  the year, month by month, and what kind of listener you were, drawn as a
  picture with your own covers and artists in it.
- The recap's own choices, under its pencil: what the charts are ranked by,
  five or ten, minutes or hours, songs and artists left off, colours from the
  covers, the cards' own or the theme, a gradient, stripes, record grooves, a
  sound wave, shapes, dots or the cover out of focus behind the writing, the
  wall of covers, each card's heading, and the name, period and address on or
  off.
- From the first of December through January, the year's recap is offered
  once at the foot of the screen.
- No song on a card is without a cover: a song no longer in the library gets
  the cover of the one it is likely to be, or a paper sleeve with its name.
  Artist photos come from Wikimedia Commons and the credit is printed on the
  card.

### ListenBrainz (experimental)

- Optional, and off until you set it up. It is the one thing in the app that
  needs an account: paste your ListenBrainz user token under Settings → Your
  data, in Experimental. With no token nothing is ever sent.
- ListenBrainz only takes listens for an account with a verified e-mail
  address. If it refuses them, the card says what it said, and the token is
  kept.
- **Send what I listen to** is a separate switch, off even after a token is
  entered. Once on, every listen the app records from then on is sent: the
  app's own rule, anything past 30 seconds.
- **Send past listens** uploads the history from before, when you ask. It
  shows how many are left, can be stopped, and carries on from where it was.
- Listens go under the title, artist and album the app shows, corrections
  included. A track with no artist is left out, and the card says how many.
- A listen recorded offline waits and is sent later. Sending happens while the
  app is open; there is no background service for it.
- The token stays on the phone. It is never written to a backup or read from
  one, and Settings shows the account name instead of it.
- After restoring a backup nothing counts as sent, so sending past listens
  sends them all again. ListenBrainz recognises the ones it has and drops them.
- **Disconnect** forgets the token and what was sent. Nothing on ListenBrainz
  is removed.
- What was sent can be looked at on your ListenBrainz page; the card links to
  it.

### Discover

- A list of songs you do not have, made from what you have been playing:
  about half from artists you already listen to, half from new ones, with no
  more than two songs by any artist.
- The taste it works from is on the phone, your own plays and skips, and
  never leaves it. ListenBrainz, Deezer and MusicBrainz are asked only about
  artists and songs: who is near whom, and what an artist is best known
  for. An artist both ListenBrainz and Deezer name counts for more, and the
  artists you play most lead the most of the list. Either may be out of
  reach and the list is still made from the other.
- Every row says why the song is there: *More from …*, *Because you play …*,
  *Like … · dream pop*.
- **Tap a song and it plays.** It goes to the front of the download queue
  and starts when it is in; the next few are kept ready, on Wi-Fi unless you
  say otherwise, so most taps play at once. The window follows the song
  that is playing. A song is fetched as the audio YouTube has, without
  conversion.
- **Thirty seconds while it arrives.** A song that is not ready yet plays
  Deezer's preview of it for the few seconds the download takes, then the
  whole song takes over from its start. A preview is in no queue, no
  history and no scrobble. It can be turned off.
- **+** keeps a song in your library, with the plays it has had; **−** turns
  it away. Swipe a row either way, or use the buttons, on the row, in the
  player and on the bar. Another song takes its place at the end of the
  list, which never reorders under your finger.
- **What you do changes what comes next.** Turning a song away counts
  against its artist for six months, keeping one counts for it, and an
  artist can be turned away altogether (and let back in, in the settings).
- **How well known** a song is does not matter unless you ask: there is a
  setting for mostly well-known songs, or mostly lesser-known ones.
- 10 to 40 songs. Refresh by hand, or on a schedule you pick. A new list
  arrives when its first few songs are ready, and songs you did not keep stay
  away: three months if you heard them, two weeks if you did not.
- No live takes, and no remaster of a song you already have. A song with no
  studio recording to be found gives up its place.
- **The video has to be the song.** A video is taken by its name; on its
  length only when its title is in another writing (いってらっしゃい for
  Itterasshai), never when its title, readable, is another song. A download
  saved under a name its video does not say is caught: Discover's own are
  fetched again, and any already in your library are listed to be renamed,
  deleted or marked right.

### Downloads

- The Search tab finds songs on YouTube by name, by link or by playlist.
- **Listen without keeping.** *Listen* on a result fetches it ahead of
  everything else into the app's own files, not your library, and plays it the
  moment it is in. Heart it, put it in a list or choose *Keep in library* from
  its menu and it is copied into the library, its history with it; otherwise it
  is deleted a week after it was fetched (Settings → Downloads & Discover sets
  how long), unless it is still in the queue.
- **Everything known about a video** (its whole name, channel, length and the
  rest) is shown when a result is held.
- Save as MP3 or keep the original audio.
- A playlist becomes a local list with the same name, in the same order and
  without duplicates.
- Downloads keep going when you leave the app, and unfinished ones are picked
  up again when you come back.
- **Nothing twice.** Importing a playlist leaves out what the library
  already has, even files copied from a computer: by the video id yt-dlp puts
  in a file's name, or by title and length; a search result already in the
  library says so.
- **One queue.** Everything fetched from YouTube waits in one line and is
  fetched one thing at a time: what you search for, a playlist, the rest of
  an album, what Discover wants. A search you type goes at once and the queue
  waits for it. What Discover fetches by itself always goes last, and only
  when nothing you asked for is waiting.
- **Downloads**, in Settings, shows the line: what is being fetched, what is
  next, and what has been. Drag to reorder, send one to the front, cancel,
  try a failed one again, pause the whole queue, or clear what is finished,
  which removes nothing from the phone.
- **A download that fails is tried once more by itself**, after a short
  wait, when trying again could help: the network, a time-out, the app being
  closed in the middle. The queue says so on the row.
- **A floating button** appears while something is being fetched and says what,
  and how much is left; it can be switched off under Settings → Downloads &
  Discover.
- **yt-dlp can be brought up to date from inside the app.** When YouTube
  changes, an old yt-dlp begins to fail. Downloads names the version in use,
  says when there is a newer one, and fetches it when you ask: from yt-dlp's
  own release, checked against that release's sums, and tried before it is
  trusted. The copy the app came with can be gone back to.

### Tapes

Books, podcasts, talks and long recordings, kept apart from the music. A view
of their own in the library, switched on in the setup or in Settings,
for anything in the **Tapes** folder of your library folder.

- **They play on from where you left them**, each one, kept by the player
  itself, so the car, the widget and a headset keep the place too. While one
  plays, the notification, the lock screen and the car show buttons that go
  back and forward by its jumps in place of previous and next, and the line
  under its title is the chapter it is in. Played
  again after a while, a tape goes back a few seconds to the start of the
  sentence; that can be switched off.
- **Out of the music.** Tapes are not in tracks, albums or artists, shuffle
  all, the songs picked to follow, Discover, the history, the stats or
  ListenBrainz, and are never crossfaded.
- **The tapes view** shows what is being listened to first, each row with how
  far in it is and how long is left and a button that carries it on. Shows you
  follow, books and other tapes can be shown together or a kind at a time, and
  sorted by when you last listened, by name or by what came newest.
- **A bookcase**, from the view button: books stand by their spines, as tall as
  they are long, the one you are part way through faces you with a ribbon in
  it, and the shows you follow are cassettes that say how many episodes are
  new.
- **Add tapes** brings them in four ways:
  - **YouTube**: a video or a playlist, a playlist becoming a numbered book in
    a folder of its own. No length limit, and the video's chapters come with it.
  - **Follow**: podcasts from Apple's podcast directory or by a feed's address,
    and YouTube channels by name or by address. A show you follow can fetch its
    newest episodes by itself (on Wi‑Fi only unless you allow mobile data), the
    episodes after the one you are on, and delete those you finished some days
    ago (one you put a mark in is kept). You do not have to follow to fetch an
    episode. Shows can be brought in
    from, and written out to, an OPML file.
  - **Books**: LibriVox's recordings of books out of copyright, from the
    Internet Archive, by title or author, in one language or any.
  - **Phone**: sound files already on the phone, copied into a folder of your
    Tapes in the order their names count.
- **In the player**, a tape has its own buttons: how far the jumps go (for
  every tape, or for one book or show of its own, which a headset, the
  notification and the car use too), a speed of its own for each book or show,
  a sleep timer that can stop at the end of
  the chapter, marks with a note at any place (shown on the bar and listed
  together on a screen of their own), its chapters, and, for a video or a
  podcast that has one, a transcript that follows along as lyrics do.
- **Listening**: silences passed over and a clearer voice, both experimental
  and off unless turned on, and the parts of a
  YouTube video that SponsorBlock's users marked as a sponsor's message,
  the channel's own advertising or a request to subscribe passed over (on unless
  switched off; asked by a short prefix of a hash of the video's id, never the
  id itself). SponsorBlock's data is by its users, at
  [sponsor.ajay.app](https://sponsor.ajay.app), under
  [CC BY-NC-SA 4.0](https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License).
- A tape's details say how far in it is, where it came from, its chapters and
  what was passed over.

### Piano Tiles

Long-press any track and choose **Play piano tiles**. The game is generated
from the song itself.

- **Charts from audio.** The song is analysed on the device, with no account
  and no server.
- **Keys land on the beat.** The song's pulse is followed from start to finish,
  so the board stays in time even when the band speeds up or drags.
- **Keys follow the tune.** The melody is tracked and its pitch decides the
  column: low notes on the left, high notes on the right. Where nobody is
  singing or playing a tune, the drums and bass decide instead.
- **A chorus is the same keys every time.** Bars that are the same music are
  found by ear (harmony, sound and rhythm) and given one pattern, rests and
  holds included. What you learned the first time still works the third.
- **A ladder of keys.** Every key has the same height and each one starts where
  the last ended. Long notes become hold keys.
- **Holds are worth their length.** Every row of one scores, and a hold counts
  as kept at 60% so your hand is free before the next key.
- **It breathes with the music.** Rows stay empty where the song is silent
  (30 dB under its usual level for 1.5 s) and where it eases off.
- **Four difficulties: Easy, Normal, Hard, Harder.** Each one runs at the same
  pace on every song, within about a fifth, whatever the tempo. A bar is always
  cut into a whole number of keys.
- **Two-finger notes** on Hard and Harder, on the moments the music hits
  hardest, never in neighbouring columns.
- **Five lives**, as hearts. Once one is lost, a heart of its own fills as you
  play cleanly, and gives it back at fifty keys in a row.
- **A combo that pays.** A key is worth ten points, and from two to seven times
  that at 50, 100, 200, 300, 500 and 750 in a row. The bar that counts the
  combo catches fire at 50 and burns higher at each step: orange, crimson,
  blue, black and red, then pink and purple, with each key struck throwing off
  more of the same. A slip, or a hold let go of early, sets it back one step rather
  than ending it.
- **The words on the board**, if the song has timed lyrics: as they are sung,
  or translated.
- **Sounds that cannot clash with the song.** Every effect is shaped noise with
  no pitch: tap, empty tap, missed key, a soft breath while holding, a rising
  sweep for a completed hold.
- **Colours from the album cover**, one shade per column.
- **Latency offset** for Bluetooth headphones.
- **Fast to start.** MP3s are decoded inside the app with minimp3, so a chart
  takes about two seconds instead of six to ten. Charts are cached after that.
- The song starts and stops with the run, and Back pauses instead of quitting.
- **The song as it is.** No crossfade, effect or equalizer under the board,
  and the run ends where the music does rather than after its last ring and
  silence. Leaving before a run starts leaves your music as it was.
- **An ending you can read.** The board stops and stays, and the score fades in
  over it. Lose, and the move that did it is marked in red: the key that got
  past is brought back to the foot of its column, an empty tap gets a mark
  under your finger. Reach the end of the song and confetti flies.

### Language and looks

- Ten languages: English, Turkish, German, Spanish, French, Italian,
  Brazilian Portuguese, Russian, Japanese and Simplified Chinese. The first
  start asks which, with the phone's own already picked, and Settings changes
  it later. The notification, the widget and Android Auto follow the same
  choice. Everything but English was translated by AI; see
  [Development](#development) if a line reads wrong.
- **Vibration that answers a touch**, and as much of it as you like: holds and
  drags, switches and choices, the stops on a slider (normal speed, 0 dB),
  results, the player's buttons and the game. Settings → Motion and vibration
  chooses all of it, the essential few, none, or a group at a time, and how
  strong. The phone's own touch-feedback switch is heeded first.
- **A short setup on the first start**: the language, the look (every theme,
  on the shelves Settings has; the app comes in Night glass), Discover,
  what a tap on a song plays and whether to keep playing similar songs, each
  step skippable. Somebody
  updating is shown, once, only the steps added since they last saw it.
- **The first start again**, from Settings → About: the setup, the offer to
  find covers and the tips, as on the day it was installed, with your music,
  lists and settings left as they are.
- **Tabs you do not use can go.** Lists, Search and Stats can each be taken off
  the bar in Settings → Screen layout; Library and Settings stay, and the order
  is yours.
- **Names under the tabs**, if you want them: the bar shows its icons alone
  until you switch the names on.
- **The tab you are on, pressed again**, goes back a step at a time: out of
  choosing tracks, to the top of the list, the search cleared, and then in
  the library to its first view and on round the others, on Search into its
  box.
- **Your own pair for day and night.** Following the phone goes between two
  themes, and you choose which: any theme for its light mode, any for its
  dark.
- **A different theme each time**, if you like: tick the themes you want and
  the app opens in one of them at random, never the one it was last in.
- **Thirty-four themes**, on shelves: hold one to see the app in it before you
  choose.
  - *Glass, light*: Frosted, Aero, Aqua, Sakura, DORFic, Citrus and Adaptive.
  - *Glass, dark*: Night, Sundown, Deep, Obsidian, Amber, Forest and Adaptive.
  - *Flat, light*: Basic, Sweet pastel, Ice, Lavender, Peach, Mint and
    Adaptive.
  - *Flat, dark*: Basic, Dark pastel, Midnight blue, Plum, Sunset, Forest and
    Adaptive.
  - *Special*: Rainy glass, Pure black for OLED, Sepia, System colours, High
    contrast and Custom.
- **Glass both ways.** In the glass themes a screen opens over the one it came
  from, which shows through out of focus, and lists scroll under the top bar,
  the tab bar and the mini player and show through them. On Android 13 and
  newer the panes bend what is behind them like a lens; older phones get the
  blur alone. What is behind a sheet or a dialog goes out of focus while it is
  open, and the player wears its cover, blurred, as its page. A switch puts a
  plain, soft gradient behind the glass in place of the picture.
- **Rainy glass** rains: drops land on the window, run together and slide down
  it. On Android 12 and older it is a still picture of the same rain.
- **Adaptive** takes its colours from the record that is playing: the accent in
  the flat ones, the whole sky behind the panes in the glass ones.
- **Sepia** warms the whole window, covers included, to keep its blue light low.
- **Every flat theme has a depth of its own**: light at the corners of the
  page, and cards raised, sunk or flat on it.
- **Custom** is a theme of your own from two or three colours: the page, the
  accent, and the cards if you want to choose them. Everything else is
  worked out, the text always so that it can be read; a colour that could
  not be read where it is used is nudged, and the editor says so.
- **High contrast** is for seeing with, not for looking at: black, white and
  yellow, every card, chip and field with a line round it, and nothing told
  apart by a shade of grey.
- **System colours** uses the palette Android 12 and newer make from your
  wallpaper.
- **Corners from square to very round**, in seven steps, with the covers' own
  set apart from the rest.
- **Bars that float**: the top bar, the tab bar and the mini player stand clear
  of the edges as panes of their own, or run the whole width, all together or
  one at a time, and neighbours can be joined into a single pane.
- **The top bar can go out of the way** as a list is scrolled down, and comes
  back with the first move up (a switch under Screen layout, off unless
  turned on).
- The game keeps its own colours whatever the theme, and so do the recap
  cards unless you choose the theme's.
- The splash screen follows the phone's light or dark mode. It is drawn before
  the app has started, so it cannot know a theme chosen inside it.

### Around the phone

- Home-screen widgets and a media notification, all with working controls, on
  a gradient made from the cover's colours:
  - **Jukebox**, one row tall;
  - **Now playing** (4×2): a large cover, a progress bar, shuffle and repeat;
  - **Up next** (4×4): the same with the next songs in the queue, each
    playable with a tap;
  - **Shuffle** (2×1): the shuffle button's choice and Shuffle recent in one
    tap.

  The now-playing ones change layout as they are resized, and the cover opens
  the player.
- **Hold a song and slide.** Held for a moment, a song on any list opens a
  ring of eight slices under the finger: play next, similar songs, add to the
  queue, details, add to a list, the album, Favorites and share. Slide onto
  one and let go, without lifting the finger in between; let go in the middle
  to call it off, or without moving to get the whole menu instead. A tape has
  eight of its own. Near the edge of the screen the ring moves in, and is
  measured from its own middle.
- Three dots at the end of every row of tracks open its menu, as holding one
  does; Settings → Lists and rows can take them away.
- **Share** in a song's menu, on the ring, or for songs chosen together: one
  song as a link, which opens it in Jukebox for whoever taps it, found in
  their library or played from YouTube; or the file itself, as a sound or as
  a document, to a chat, a mail, a phone nearby.
- **Song links from YouTube Music and Spotify open here too**: shared to
  Jukebox from the other app, or tapped, once Android has been told to send
  them here (Settings → Downloads & Discover). The song is found in your
  library, or offered to listen to or download.
- Pause, then swipe the notification away to close the music.
- Playback keeps going with the app closed.
- A landscape layout: tabs move to a rail on the left, the player to a panel on
  the right.
- A "hold the decoration still" switch for older phones. It turns off the
  decorative animations, the blur and the glass, and leaves the game playable.
  Android's own "Remove animations" does the same.
- Usable with TalkBack: every control is named, sliders and the scrubber move
  by swipe, queue and list rows have move actions, and progress is read out.
  Rows grow with large text instead of cutting it off.

### With your computer

[Jukebox Desktop](https://github.com/Kayra5138/JukeboxDesktop) is the same
player for a computer. Pair the two once, under Settings → Sync, by scanning the
QR code it shows or typing the code beside it.

- **Directly between the two**, over your home network and encrypted. There is
  no server and no account, and nothing goes through the internet.
- **Kept in step by itself**: listens and skips, lists and favorites, tags,
  details and covers you corrected, where songs are trimmed, your place and
  marks in each tape, the shows you follow, and settings. The theme, the language and what plays next
  can each be kept apart instead.
- **Songs go across too.** Songs and tapes new on the computer come to the
  phone by themselves, if you like, and the older ones it alone has are listed
  to pick from.
- **Carry on where the other left off**, in either direction, from the same
  place in the song and with the queue after it.
- **Play on the computer from here**: a song, an album or a list, now, next or
  at the end of its queue; and what it is playing can be controlled from the
  phone.
- **Both at once.** The two play the same song at the same moment, and whatever
  you do on either happens on both, until you let go.

### Android Auto

- Four tabs: Home, Tracks, Albums, Lists. Everything is cover tiles.
- Home starts with Continue, Shuffle recent and the shuffle button's choice
  (Shuffle all unless you chose something else), then a Tapes
  tile and the three tapes you are part way through, then what you played
  lately.
- Tapes holds the shows you follow and your books, each a tile, then other
  folders of tapes and tapes on their own. A show or a book lists what you are
  part way through first, then a show's newest episodes or a book's parts in
  order, each saying how many minutes are left or that it was played. A tape
  plays with the rest of its show or book after it, from where you left it.
  It is a tile on Home rather than a fifth tab because a car shows four.
- While a tape plays, the car's buttons go back and forward by the tape's
  jumps, and the line under its title is the chapter it is in, where it has
  chapters.
- Each shelf has a Sort tile at its head: by name, artist, recently added,
  most played or recently played.
- Search works typed or spoken, and finds tapes by their own name or their
  show's or book's.
- Names and covers are the ones the phone shows, corrections included.

### Your data

- **Export everything** in Settings writes one zip: listening history, skips,
  lists, tags, track details, where songs are trimmed, lyrics and translations,
  covers, settings and the sound setup, and of tapes the shows you follow, where you are in each tape,
  your marks and the tape settings.
- Not in it: the music itself, the download history, the library folder and
  anything about a ListenBrainz connection, its token least of all.
- **Back up automatically**, off until turned on, saves that same zip by itself
  every day or every week, with the app open or closed, into a folder you pick
  once with Android's folder picker. The newest five are kept unless you choose
  another number; only files named `Jukebox-backup-…zip` are ever deleted.
- Your data shows the folder, when the last backup was made and a **Back up
  now** button, and says so if the folder was moved, deleted or its permission
  taken back. The folder and the switch stay on this phone, out of the backup.
- **Import** reads that zip on any phone. Songs are found again by file name,
  then by title, artist and length, because a song's id differs between phones.
- Before anything is written you see what is in the backup and how many of its
  songs are on this phone.
- If the phone already holds data you choose: **Merge** adds the backup to what
  is here and removes nothing, **Replace** swaps it in.
- Merging the same backup twice adds nothing. A listen is counted once.
- The write is all or nothing. A failed import leaves the phone as it was.
- A file that is moved, or given a new id by Android, keeps its history, tags,
  lyrics and places in lists. Where size and length agree it is followed
  without a word; where it is less sure, **Same song?** appears in Settings →
  Library and asks.
- **Import listening history** brings in what you played elsewhere, from the
  files the services let you download: Last.fm scrobbles as a CSV export,
  Spotify's `StreamingHistory_music_*.json` or extended
  `Streaming_History_Audio_*.json`, Apple Music's
  `Apple Music - Play History Daily Tracks.csv` from Apple's privacy page,
  YouTube Music's listens from Google Takeout's watch history (a page or
  JSON, in any language), and a ListenBrainz export. Pick one file or several, or the zip they came
  in; only the history files are read out of a zip, never the rest of what
  Spotify or Apple puts in it. Apple's says how often a song was played on a
  day and in which hours, so each listen is placed in one of those hours.
- Each listen is matched to a song in your library by artist and title,
  ignoring case, accents, punctuation, guests and "Remastered" notes. Songs
  you do not have are kept under their names and still count in Stats.
- Before anything is written you see how many listens there are, the dates
  they span and how many are of songs in your library. Plays under 30 seconds
  are left out, and so is anything already in your history, so importing the
  same file twice adds nothing.
- Imported listens are never sent to ListenBrainz, not even by **Send past
  listens**. They travel in a backup like any other. Nothing leaves the phone.
- **The songs of a history not on this phone** can be brought to it: the most
  listened to first, as many as you choose, fetched from YouTube and each
  given its listens as it lands, in a new list if you like.

## What touches the network

Playback, the library, stats, lists and the game work fully offline. These are
the only things that go out. None of them needs an account or an API key, except
the last: sending your listens to ListenBrainz needs your token for it, and is
the only one that sends anything about you.

| When you | It talks to |
| --- | --- |
| Look up a track's details | MusicBrainz, iTunes Search |
| Find the rest of an album | MusicBrainz, YouTube (the track list, where MusicBrainz has none, and the songs) |
| Fetch lyrics | LRCLIB |
| Translate lyrics | Mozilla (model download, once per language); LRCLIB (the original writing of romanised lyrics) |
| Open a recap | MusicBrainz, Wikimedia Commons (artist photos), Deezer (the cover of a song heard elsewhere and not in the library, by its name) |
| Bring the songs of an imported history to the phone | YouTube |
| Ask for recommendations | ListenBrainz, Deezer and MusicBrainz (artists and songs; nothing about you), Cover Art Archive and Deezer (covers), YouTube (the songs) |
| Tap a recommendation that is not ready | Deezer (a thirty-second preview, unless turned off) |
| Keep playing new songs when the queue runs out (if chosen) | The same as Discover: ListenBrainz, Deezer and MusicBrainz about artists, YouTube for the songs |
| Open Downloads, or ask for a download | GitHub (whether there is a newer yt-dlp; at most once a day, and it can be turned off) |
| Press Update on the Downloads screen | GitHub (the newer yt-dlp, about 3 MB) |
| Use the Search tab | YouTube |
| Search for a podcast on Add tapes | Apple's podcast directory (iTunes Search) |
| Search for a YouTube channel, follow one, or open it | YouTube (the channel's page and its videos, read as a desktop browser would ask for them, which is the only way YouTube shows them, with a cookie that skips its consent page) |
| Open or follow a podcast, and while a followed show looks for new episodes | The podcast's own host (its feed, its episodes, and its chapters and transcript where it has them), over https |
| Search for or open a book | The Internet Archive |
| Play a YouTube tape with sponsors passed over (on unless switched off) | SponsorBlock (a short prefix of a hash of the video's id, never the id itself) |
| Show what is said in a YouTube tape | YouTube (the video's captions) |
| Open the app, at most once a day | GitHub (whether there is a newer Jukebox; it can be turned off under Settings → About) |
| Share a song as a link | Nothing. The link is to `jukeboxandroid.github.io`, the app's page on GitHub, which opens Jukebox where it is installed; the song rides after the `#`, which a browser never sends, so GitHub does not see it |
| Open a link to a song someone shared | YouTube, to play or fetch it where it is not in your library |
| Open a song link from YouTube Music or Spotify | YouTube or Spotify (which song the link is) |
| Pair with a computer | That computer, over your home network and encrypted; nothing through the internet |
| Press Open GitHub on Report a problem | GitHub, in your browser (the report you have just read; nothing is sent otherwise) |
| Browse in the car | iTunes (a cover not saved yet, fetched once) |
| Connect ListenBrainz and switch sending on | ListenBrainz (your listens) |

## Requirements

To build it. To run it, see [Install](#install).

- Android 10 (API 29) or newer, 64-bit ARM
- Node 22.6+ (the tests run TypeScript directly through Node's type stripping)
- JDK 17
- Android SDK, plus the NDK and CMake 3.22.1 from the SDK manager

## Building

```bash
npm install
npm test                 # 2,800 tests, pure logic
npx tsc --noEmit         # typecheck

npx expo prebuild --platform android

cd android
./gradlew :jukebox-audio:testDebugUnitTest   # over 600 more, in Kotlin
./gradlew :app:assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

Good to know:

- `android/` is generated and not in the repository. Run `prebuild` once in a
  fresh checkout, and again whenever `app.json` or a config plugin changes.
- The first build compiles the translation engine from source: about 20 MB of
  C++ to fetch and roughly a minute to build. After that it is cached. TagLib
  is fetched and built the same way and adds a few seconds, and FFmpeg with
  LAME about half a minute; they need `bash`, `curl` and `make`.
- `./gradlew :jukebox-audio:checkTagWriter` builds the tag writer for your
  computer and runs it over files made up for the purpose. It needs a desktop
  C++ compiler and zlib's headers, and no build depends on it.
- Builds are `arm64-v8a` only. The translation engine does not compile for
  32-bit ARM or x86, so the config plugin pins the architecture for you.
- Your own builds are signed with the debug keystore, which is fine for your
  own phone. The APKs on the Releases page are signed with a private key (see
  `scripts/release-apk.sh`), so Android will not install one over the other.
  Uninstall first if you switch.
- If an installed build runs stale JavaScript, clear the bundle cache:
  `rm -rf android/app/build/generated/assets/react`
- Icons are generated from `assets/source` by `scripts/icons.sh` (needs
  ImageMagick).
- `scripts/android-auto.sh` opens the Desktop Head Unit against your phone as a
  720p dashboard. `AUTO_SCREEN=small`, `1080p` or `wide` picks another screen.
- Android Auto hides sideloaded apps unless its "Unknown sources" developer
  switch is on. Installing with `adb install -r -i com.android.vending` gets
  your own build listed without it.

## Permissions

| Permission | Why |
| --- | --- |
| `READ_MEDIA_AUDIO` | Reading your music |
| `POST_NOTIFICATIONS` | The playback notification |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Playing in the background |
| `FOREGROUND_SERVICE_DATA_SYNC` | Downloads and lookups that outlive the screen |
| `MODIFY_AUDIO_SETTINGS` | Attaching the bass boost, surround and loudness |
| `WAKE_LOCK` | Keeping the phone awake while music plays, a download runs or a lookup goes on |
| `INTERNET`, `ACCESS_NETWORK_STATE` | Lookups, lyrics, downloads, and telling "offline" from "failed" |
| `CAMERA` | Scanning the QR code that pairs the phone with a computer; asked for only then, and typing the code does without it |
| `CHANGE_WIFI_MULTICAST_STATE` | Finding the paired computer on your home network |
| `VIBRATE` | Haptics on swipes and in the game, and the buzz when a shake adds time to the sleep timer |
| `RECEIVE_BOOT_COMPLETED` | Keeping the work done with the app closed scheduled after the phone restarts: the followed podcasts' check for new episodes, and Discover's songs kept ready |

There is no permission to write to storage. Deleting a track, and writing
details into a file, each raise a system dialog that grants those files, that
once.

Two things are switched off on purpose: `SYSTEM_ALERT_WINDOW` is blocked (a
music player has no reason to draw over other apps), and `allowBackup` is
false, so your listening history cannot be pulled over `adb`. Getting it out is
your call: Settings, Export everything.

## Project layout

```
src/
  app/          screens, file-routed with expo-router
  components/   shared views
  screens/      the larger screens the routes point at
  screens/tiles/  the game's screen, in its parts
  lib/          everything that is not a view
  lib/i18n/     every word the app says, a file per area and per language
  lib/theme/    the colour tokens and the themes, one file each
  lib/tiles/    the game's rules: pure functions, fully tested
  lib/sync/     keeping in step with a computer
  lib/dj/       the DJ deck's keys, tempos and crate
modules/jukebox-audio/
  android/      Kotlin: playback, library, downloads, effects, the DJ deck, sync, chart analysis
  android/src/main/res/   the native side's words, in each language
  android/src/main/cpp/   the in-app MP3 decoder (one C file) and the tag writer on TagLib
  src/          the module's TypeScript surface
assets/source/  the icon as drawn; every other size is generated
docs/           the protocol the phone and the computer speak, and the pictures here
scripts/        icons, genre vocabulary refresh, release signing, Android Auto helper
```

## How it works

- **Stack:** Expo SDK 57, React Native 0.86 (new architecture, Hermes), React
  19, expo-router, Reanimated 4, expo-sqlite.
- **Playback** is a Media3 `MediaLibraryService` holding an `ExoPlayer` and the
  whole queue. The notification, the widget, the car and the app all talk to it
  through a `MediaController`. No JavaScript has to be running for music to
  play, which is why a media button still works after the app is gone.
- **The service never opens the app's database.** It reads with Android's
  SQLite, the app writes with expo-sqlite's own, and two copies of SQLite in
  one process cannot see each other's locks: one read from the service used to
  delete the write-ahead log under the app, and everything saved afterwards was
  lost at the next restart. The app now writes what the service needs into a
  small copy and hands it over by rename.
- **A crossfade is made on one output.** The opening of the next song is
  decoded ahead of time and mixed into the last seconds of the one playing,
  sample by sample, inside the player's own audio chain. When the player then
  moves on by itself, the frames already heard are dropped and the song carries
  on from the one after. There is no second player to start late or to be kept
  in step.
- **Loudness, the crossfade's mix, the equalizer and the effects are stages of
  that one chain**, in that order, so each half of a crossfade keeps the level
  worked out for its own song.
- **Sync is a protocol both apps are tested against.** It is written down in
  [`docs/sync-protocol.md`](docs/sync-protocol.md), with a file of cases each
  side has to pass. The phone and the computer share a key from pairing, and
  every frame after the greeting is sealed with ChaCha20-Poly1305. Each keeps a
  log of changes with a clock that orders them, so either can be away for as
  long as it likes.
- **The game borrows the player.** For a run the speed and pitch go to normal
  and the queue is set aside; both come back afterwards, and nothing played
  under a run counts as a listen.
- **Words and colours are tables.** A screen asks for a string by name and a
  colour by role. A language is a set of files the compiler checks against
  the English, and a theme is one file of colours, tested for contrast. A
  theme of glass is still that: its page, its sheen and its blur are said
  once beside its colours, and no screen asks whether it has them.
- **The media session is closed to strangers.** Only the app itself, the system
  and known browsers (Android Auto, Wear, Assistant, system UI, Bluetooth) may
  connect.
- **The game board** runs on the UI thread with Reanimated worklets. Tiles are
  moved with transforms only, so a frame never reaches layout.
- **The game clock never jumps.** When it disagrees with the audio it changes
  its rate by a bounded amount until they agree again. A position that jumps is
  a board that stutters.
- **Chart analysis** is Kotlin, in two passes. A short window finds the onsets
  and, from their autocorrelation, the song's smallest steady step; dynamic
  programming then lays a line on every step. A long window gives harmony,
  timbre and the melody (harmonic summation and a Viterbi path).
- **The board runs in grid time.** The chart says where each step really falls
  in the recording, and the board reads the player's position through that, so
  rows stay equal while the clock bends with the band.
- **One gate to YouTube.** Every call to the extractor passes through one
  gate on the phone, and jobs wait in one persisted list. A song can be
  queued by name: the phone keeps its place and its turn, and the choice of
  video stays with the one matcher there is, in JavaScript, asked through a
  long poll so that it works with the app behind another, where timers stop.
- **Tests cover logic, not UI:** calendar arithmetic for stats, tag weighting,
  the shuffle spread, lyric parsing, crossfade rules, backup merging, the game's
  rules. The Kotlin tests render audio buffers and measure what came out.
- **A backup is a zip** with one JSON document and the cover files. Merging is
  a pure function over two sets of tables, tested against a real SQLite, and
  the result goes in under a single transaction.
- **The translation engine, the MP3 decoder, the tag writer and the
  downloader's FFmpeg are built from source.** Bergamot, minimp3, TagLib,
  FFmpeg and LAME are fetched at pinned releases and rejected if their SHA-256
  does not match; FFmpeg holds only what the downloads use. The downloader's
  Python is the exception: it comes prebuilt with its wrapper, checked by
  SHA-256, with what yt-dlp has no use for left out.

## Development

Jukebox is made by one person. The day-to-day work happens in a private
repository, and each release is published here as one commit holding that
release's code: the history here is a commit per version, not every change.

- **Bugs and ideas** are welcome as
  [issues](https://github.com/Kayra5138/JukeboxAndroid/issues). There is a form
  for each. Settings → About → Report a problem fills the bug form in for you
  with the version, the phone and the app's recent errors (scrubbed of names,
  paths and addresses), and shows all of it before anything is sent.
- **If a screen cannot be drawn**, only that page says so; the tabs stay, and
  the rest of the app can still be reached. Copy the details under the message
  copies what went wrong and where, the version and the phone, to send to
  whoever can look into it.
- **Translations.** English is written by hand. The other nine languages,
  Turkish included, were translated by AI and have not yet been checked by
  a native speaker; the app says so on its language screen. If a line
  reads wrong in yours, an issue saying where it is and how it should read is
  the most useful thing you can send. Each language is a folder under
  `src/lib/i18n/` and a `strings.xml` under
  `modules/jukebox-audio/android/src/main/res/values-*/`.
- **Code.** Pull requests are read, but because of how this repository is
  published they are not merged here. A change that is taken is applied by
  hand and arrives with the next release, credited in its notes. For anything
  bigger than a fix, an issue first saves both of us time.
- Before sending code, `npm test` and `npx tsc --noEmit` should pass; see
  [Building](#building) for the Kotlin tests.

## Licence

Copyright (C) 2026 Kayra5138. **GPL-3.0-or-later**, see [LICENSE](LICENSE).

- Copyleft on purpose: if you get the app you get the source, and whatever is
  built on it stays open.
- There is nothing proprietary in the build. Translation is Bergamot (MPL-2.0),
  language detection is `franc` (MIT), the MP3 decoder is minimp3 (CC0), and
  tags are written into files by TagLib (LGPL-2.1).
- Version 3 because Media3 and AndroidX are Apache-2.0, which is compatible
  with GPL-3.0 and not with GPL-2.0.
- The icon drawings in `assets/source` are mine, under the same licence.
- Every third-party component is listed in
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Jukebox is not affiliated with or endorsed by any service it talks to. YouTube
is a trademark of Google LLC. Firefox and Bergamot are Mozilla projects.
MusicBrainz, ListenBrainz and the Cover Art Archive are MetaBrainz Foundation
projects. What you do with a downloader is between you and whoever holds the
rights to what you point it at.
