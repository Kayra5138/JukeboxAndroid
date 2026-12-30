# Jukebox sync protocol, version 1 (draft 5, 10 Dec: phase 4, files, agreed)

This is the one description both apps build to: the phone (Jukebox, Kotlin + TS) and the desktop
(Jukebox Desktop, Rust). The plan and Kayra's decisions are in `sync-plan.md`. Every rule that
can be checked by a machine has cases in `sync-vectors.json`, made by `sync-vectors.py` (Python
`cryptography`). Both sides test against that file. A change here bumps the version and the
vectors together.

The Android side's notes (Jukebox session, 9 Dec) are built in:
- live features only while the app is open or playing;
- reconnecting is normal;
- typing the address is first-class;
- a symmetric AEAD with HKDF;
- song identity is not a media-store id;
- received files that collide are kept apart;
- the output latency is reported for playing together.

## 1. Roles and transport

- **Roles.** The desktop listens and the phone connects. The phone connects whenever it is open, playing, or run by its periodic work. The desktop never needs to reach a phone that is not connected: everything it has for the phone waits for the next meeting.
- **Transport.** One TCP connection carries everything, on port **47123** by default. The desktop may fall back to any free port, and says which in its announcement and its QR.
- **Reconnects.** A connection may drop at any moment. Every exchange is idempotent, so starting over is always correct.
- **Frames.** Each frame is a 4-byte big-endian length `L`, then `L` bytes. After the greeting (§3), the bytes are an AEAD ciphertext with its 16-byte tag. `L` ≤ 1 048 592 (1 MiB of plaintext + 16).
- **Plaintext.** UTF-8 JSON, one object per frame, with its type in `"t"`. Unknown types are ignored, which is how version 1.x grows. Unknown fields are ignored too.

## 2. Finding each other

- **Typing the address is first-class**, not a fallback. On some networks and Android versions mDNS fails: Kayra's ufw drops inbound UDP 5353, and Android is adding a local-network permission. So Settings › Sync on the phone has a field for `host:port`. The QR carries every address the desktop has (§3.1), and the phone remembers the last address that worked for each paired desktop and tries it first.
- **mDNS when it works.** The desktop announces `_jukebox._tcp` with the TXT records `id=<device id>`, `name=<name>` and `v=1`. The phone browses with NsdManager.
- **Order of attempts:** the last good address, then the QR's addresses, then mDNS results.
- **`hello`: the desktop says it is there** (11 Dec, Kayra: opening Jukebox on either device should connect at once). The desktop cannot reach the phone, which only ever connects to it.
  - **The frame:** a UDP broadcast to port 47123 (the TCP port's number, in UDP), plain JSON: `{"t":"hello","id":<desktop id>,"name":<name>,"port":<TCP port it listens on>}`. It says only what the mDNS announcement says. It is sent by the desktop, so no firewall rule is needed on it.
  - **When the desktop sends it:** as Jukebox opens, as its window comes to the front, and every 30 s while no phone is linked.
  - **The phone** listens while the app is in front. On a `hello` from a paired desktop it is not linked to, it puts that address first and connects at once.
- **How often the phone tries without a `hello`:**
  - 2 s after the app opens;
  - every time the app comes to the front;
  - every 15 s while the app is in front or music plays and there is no link;
  - every 15 min in the background (Android's floor).
  - The TCP connect gives up after 2.5 s.

## 3. Pairing and the encrypted channel

### 3.1 The QR

The desktop's Settings › Sync › "Pair a phone" shows a QR whose text is:

```
jukebox-pair:1?id=<desktop id>&name=<url-encoded name>&a=<addr:port>[,<addr:port>…]&s=<secret>
```

- `s` is 32 random bytes in base64url without padding.
- **Addresses** (`a`): every address the desktop has, except IPv6 link-local ones (`fe80::`), which a phone cannot use without a scope id. A reader still parses them.
- The QR is valid for one pairing, within 5 minutes. After that the desktop forgets the secret.
- Device ids are random UUIDv4 strings, made once per install and kept forever.
- **A typed code** (Kayra, 9 Dec: either way, whichever is preferred). Next to the QR, the desktop shows its addresses and a code of 10 characters from Crockford's base32 alphabet (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`), about 50 bits, shown as one block of ten, `XXXXXXXXXX`, with no dash (9 Dec, Kayra). The code is valid exactly as long as the QR: 5 minutes, one pairing.
  - **The secret:** for a typed pairing, `secret` is the code's 10 characters, upper case, ASCII, without the dash. Everything from here on is derived from those bytes, exactly as from the QR's 32.
  - **Reading what is typed:** case does not matter; a dash or spaces someone adds are dropped. `O` is read as `0`, and `I` or `L` as `1`.
  - **Its strength:** the pair tag of a typed code is SHA-256 of about 50 bits, so someone listening could find the code offline in about a GPU-day. That is far past its 5 minutes, so the code's life must stay this short.
  - **Failed attempts:** after 3 attempts that fail key confirmation, the desktop drops the pending code and the QR with it, and shows a new pair.
- The pair key is `K = HKDF-SHA256(ikm = secret, salt = empty, info = "jukebox pair v1", 32)`. Both sides keep `K` per paired device, never the secret.

### 3.2 Greeting (in clear)

- The client sends `{"t":"hi","v":1,"id":<client id>,"name":<name>,"kind":"phone","n":<32 random bytes, base64url>}`.
- When pairing, it adds `"pair":<pair tag>`, where the pair tag is the first 8 bytes of `SHA-256(secret)` in lowercase hex. This tells the desktop which pending QR is meant.
- The server answers `{"t":"hi","v":1,"id":<server id>,"name":…,"kind":"desktop","n":<32 random bytes>}`.
- If the server knows no key for that client and no pending QR matches, it closes the connection without a word.

### 3.3 Session keys

```
k_cs = HKDF-SHA256(ikm = K, salt = n_client ‖ n_server, info = "jukebox c2s v1", 32)
k_sc = HKDF-SHA256(ikm = K, salt = n_client ‖ n_server, info = "jukebox s2c v1", 32)
```

- **AEAD:** ChaCha20-Poly1305 (RFC 8439). On minSdk 29 that is "ChaCha20/Poly1305/NoPadding"; on the desktop, the `chacha20poly1305` crate.
- **Nonce:** 4 zero bytes, then a 64-bit big-endian counter. Each direction has its own counter, starting at 0 and growing by 1 per frame. The counter is the replay protection: a frame that fails to open ends the connection, so a repeated or reordered frame cannot pass. No counter is ever reused under one key, because the keys are new for every connection.
- **AAD:** the frame's 4 length bytes.
- **Key confirmation.** The first encrypted frame each way is `{"t":"ready","n":[n_client, n_server]}`, echoing both nonces. If it fails to open or the echo differs, the connection is closed. On a pairing connection, a good `ready` from the client completes the pairing: the desktop stores `K` under the client id, forgets the QR, and both sides show the device as paired.
- **Unpairing.** Either side forgets `K`. The other learns of it on its next attempt, which is then silently refused, and shows "no longer paired".

## 4. Song identity

- **Shared id.** A song shared between devices is named by a **sid**: a UUIDv4 made by the first device to log anything about that song. It is never a media-store id or a database row id.
- **Mapping table.** Each device keeps `sid ↔ local song` in a table, and records a **fingerprint** beside each mapping so that it can find the song again after its store is rebuilt.
  - The fingerprint is the file size, the duration in whole seconds, and the hex SHA-256 of the **last** 64 KiB of the file (`tail`).
  - The tail is used because tag editors rewrite the start of a file.
  - Before hashing, tag blocks at the file's end are taken off, because editing a title rewrites them too. Strip, in this order:
    1. a trailing ID3v1 block: the last 128 bytes, if they start with `TAG`;
    2. then a trailing APEv2 tag: a 32-byte footer starting with `APETAGEX`, whose little-endian size field at offset 12 counts the items and the footer; a header, if the flags at offset 20 have bit 31 set, adds 32 more.
    Then hash the last 64 KiB of what remains, or all of it if it is shorter. `size` stays the whole file's.
  - The duration in seconds is only for the fallback match: MediaStore and the desktop's decoder can differ by about a second on VBR files.
  - When the app itself rewrites a file (writing tags), it updates the fingerprint in the same transaction.
- **Matching.** A song that arrives in an op with an unknown sid is matched locally:
  1. Exactly equal `size` and `tail` is a match.
  2. Otherwise, the existing backup rule (`matchTracks`: size and duration within 1 s) on the `about` hint the op carries (§5.2).
  3. Otherwise the sid is kept as a song "only on the other device" (§8.1).
- **Songs with no file.** The phone's history holds songs on no device: imported YouTube Music history, with ids like `absent:<…>`. They have plays but no file. They get a sid like any other, with a `song.about` that has `title`, `artist` and `dur_s` but no `size`, `tail` or `path`. They match by name only: `foldForMatch` of title, and of artist, both equal. They never appear in the "only on the other device" list.
- **Aliases.** Two devices that knew a song before they paired make two sids for it. When matching joins them, the device that notices writes a `song.alias` op `{from: <larger sid>, to: <smaller sid>}`. From then on both sides read `from` as `to`. An alias is never undone.

## 5. The change log

### 5.1 An entry

```json
{"d":"<device id>","s":<seq>,"c":"<hlc>","k":"<kind>","key":"<key>","v":<value or null>}
```

- **`s` (sequence):** starts at 1 per device and grows by 1 with each entry. There are no gaps.
- **`c` (hybrid logical clock):** written as `"<ms>.<counter>"`. `ms` is wall-clock Unix milliseconds and `counter` is 0–65535.
  - When a device logs a change: `ms = max(now, last.ms)`; the counter is `last.counter + 1` if `ms == last.ms`, else 0.
  - When it receives an entry: `last = max(last, received)`, so later local changes sort after what was seen.
  - Order: `(ms, counter, d)`, compared in that order; `d` compares as a string.
  - **Counter overflow:** if the counter would pass 65535, `ms` is moved on by one and the counter starts again at 0.
- **`v` = null** is a tombstone: the thing was deleted.

### 5.2 Kinds

| kind | key | value | conflict rule |
|---|---|---|---|
| `play` | sid | `{at: ms (started), heard: ms (listened), done: bool (completed), from: "phone"/"desktop", source?: where an imported listen came from (the phone's Last.fm, Spotify… imports)}` | append-only. Every play is kept; a duplicate `(d, s)` is ignored |
| `skip` | sid | `{at: ms, after: ms}` | append-only |
| `tape.listen` | sid | `{at: ms, heard: ms}` | append-only (the phone's `tape_listens`: kept apart from song plays) |
| `song.alias` | from-sid | `{to: sid}` | permanent |
| `song.about` | sid | `{title, artist, album, dur_s, size, tail, path, added?}`: `added` is when the file came into this device's library, in ms (the phone's MediaStore DATE_ADDED; on the desktop, when its scan first saw the file, else the file's mtime). Every about logged from 11 Dec carries it | latest wins. Only a hint for matching and for the "only on the other device" list |
| `song.field` | `sid/field` | string, number or null | latest wins per field. The fields are exactly the phone's editable ones: `title`, `artist`, `album`, `genre`, `year`, `track`, `disc`, `albumArtist` |
| `song.cover` | sid | `{hash: sha256 of the picture}` or null | latest wins. The picture itself travels as a file (§8) |
| `song.fav` | sid | true / null | latest wins |
| `song.trim` | sid | `{from: ms, to: ms or null}` or null | latest wins. Where the song starts and stops being played (§5.4) |
| `aside` | `<kind>/<key>`: kind is `track` (key sid), `album` (album name + U+001F + album artist), `artist`, `folder` (path relative to the library root) or `tag` | true / null | latest wins |
| `song.tags` | `sid/<tag>` | `{at: position}` / null | latest wins per tag. Only tags whose source is `manual`; looked-up ones (`musicbrainz`, `itunes`) travel as `cache.lookup` |
| `list` | list id (UUIDv4; Favorites is `favorites`) | `{name, smart?, rule?, tag?, pinned?, cover_sid?, cover_hash?}` or null | latest wins. Extra fields are kept as they are |
| `list.items` | list id | `[sid, …]` (whole order) | latest wins, for the whole list |
| `tape.place` | sid | `{p: ms, d: ms, u: at, f: finished}` | latest wins (`TapeStore`'s fields) |
| `tape.mark` | mark id (UUIDv4) | `{sid, at: ms, note}` or null | latest wins |
| `tape.follow` | feed URL | `{title, next (episodes ahead to fetch), folder}` or null | latest wins. Extra fields are kept as they are |
| `setting` | the setting's key | its stored value | latest wins. Only keys marked shared in `sync-settings.json` |
| `cache.lyrics` | sid | `{synced?, plain?, source}` | latest wins (shared cache) |
| `cache.lookup` | `sid/<what>` | the found answer | latest wins (shared cache). `sid/cover` (13 Dec): `{hash}` of a cover a lookup found (a song's own lookup, or its record's cover search) or a download kept (the picture a finished download fetched, which the song wears where its row has no cover and none was taken off; 16 Dec), the picture travelling by its hash as `song.cover`'s does (§8). Logged for rows that are no edit of somebody's (an edit's cover goes as `song.cover`), for every song a record's cover search put a cover on, and for every song wearing its download's picture; once at the first meeting for every such cover there is. Received: worn as a cover given to the song (`shared_covers`) where it has no picture of its own and none was taken off; never written into its row, never logged back |

- **Phase 2 decisions** (both sides, 9 Dec):
  - **Favourites:** they travel only as `song.fav`, one entry per song. A `list` or `list.items` entry with the id `favorites` is ignored.
  - **Cover hash:** `song.cover`'s `hash` is the SHA-256 of the stored picture's bytes, not of the file that was picked. Each side keeps the picture by its hash, so that it can answer `get`.
  - **`song.cover: null`:** the song goes back to its own cover (embedded or folder). It does not mean that the cover was removed.
  - **A list edited here keeps the other device's songs:** when a device logs `list.items` for a list it changed, every sid of the latest held order that it does not have stays in, placed after the song it followed there. Editing a list must never drop songs only the other device has.
  - **Joining twins on arrival** (the phone's joinKnown, 10 Dec: the first meeting doubled every list). Before anything is logged, an incoming `list` with an unknown gid joins a local list with the same name, kind (plain or smart) and tag, provided that list is not yet shared: it has no gid, or only this device's entries under it. An incoming `tape.mark` joins a local mark with the same track and note, within 1 s of position.
    - **The local item's own gid:** if the joined item already had one, it is logged null (`list` with `list.items`, or `tape.mark`) and unbound, so the other device deletes the copy it made of it.
    - **A joined list keeps every song:** when the joined list's `list.items` arrives, the songs the local list had are kept after the incoming ones, and the whole is logged back, so that neither device loses a song added on it alone.
  - **Mending twins already made** (the phone's mendTwice). Two lists with the same name, kind, tag and rules, one of them first logged by the other device, are twins; marks are matched as above. A device deletes its copy of the other's, which logs the other's gid null.
    - **Songs before the delete:** the songs of the deleted twin are first put into the one kept, the deleted twin's songs after the kept one's, and logged with it, so that no song is lost.
    - **Twins from one device:** twins that both came from this device are left alone.
  - **`list.items` with unknown songs:** a received entry keeps only the songs this device knows. It stays waiting (`applied = 0`) and is applied again as the rest become known.
  - **`aside` of lists:** an `aside` entry is never sent for a list.
  - **`tape.follow`:** extra fields are read when present (`author`, `image`, `subscribed_at`), and `next` is the phone's `next_count`. Both devices log and apply them (11 Dec: the desktop follows shows too): logged on following, on a change of `next`, title, author or image, and on letting go (null); `keep`, `auto_download` and `fetch_next` stay each device's own. Applied: null lets go of the show and drops what it was fetching by itself; otherwise the show is followed, or its fields updated, `subscribed_at` taken from the value only when it is new.
  - **`tape.place`:** logged when a tape is paused, left or runs out, not on the periodic saves while it plays.
  - **Listens are logged from the history tables,** by a watermark per table (the local keys `sync:logged:plays`, `:skips` and `:tapes`), so imported and restored history is caught too.
  - **Listens are never doubled:** a listen whose kind, key and `$.at` are already in the log is not logged again, and an incoming play whose `track_id` and `started_at` are already in `plays` is not inserted.
  - **A play of a song with no local match** is written under the phone's `absent:` id: FNV-1a of `looseSongKey(title, artist)`, from `song.about`, the same id that imported history uses. So Stats and Recap count both devices. Skips of such songs are dropped and marked applied. A `tape.listen` waits (`applied = 0`) when its `song.about` has a `size`, meaning the tape is a file on the other device, and is applied once that tape has been fetched; without a size it is dropped.
- **`cache.lyrics`:** a device logs only words whose source is `lookup` or `manual` (a missing source counts as `lookup`). It reads them by a `fetched_at` watermark (the local key `sync:logged:lyrics`) and skips any whose value equals the latest held entry. Applying never overwrites words whose source is `file` or `lrc`, which are that device's own, and it drops the song's translations. After applying, the watermark is raised past what was written.
- **Applying may wait.** An op is received, and counts as received (it is in the vector and acknowledged), as soon as it is stored. Making it real may wait. The phone keeps its edits in the files' own tags, and rewriting a file it did not create needs the system's consent once per batch (MediaStore `createWriteRequest`). So it keeps `song.field` and `song.cover` ops as pending edits and applies them in the foreground after one consent. Meanwhile, what it shows for the song is the pending value.
- **Latest wins:** the entry with the greater `(c, d)` is the state, and an older entry arriving later changes nothing. Entries are kept until both devices have acknowledged them (§6), then compacted: for each `(k, key)`, everything but the newest is dropped. `play` entries are never dropped.
### 5.3 Tables (the same on both devices)

Both apps make these with the same text. The phone makes them in its next migration; the desktop runs "IF NOT EXISTS" after the phone's migrations, and its schema test holds them to the phone's text.

```sql
CREATE TABLE IF NOT EXISTS sync_log (
  device  TEXT    NOT NULL,
  seq     INTEGER NOT NULL,
  ms      INTEGER NOT NULL,
  counter INTEGER NOT NULL,
  kind    TEXT    NOT NULL,
  key     TEXT    NOT NULL,
  value   TEXT,
  applied INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (device, seq)
);
CREATE INDEX IF NOT EXISTS sync_log_kind_key ON sync_log (kind, key);
CREATE TABLE IF NOT EXISTS sync_seen (
  device TEXT PRIMARY KEY NOT NULL,
  seq    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_songs (
  sid      TEXT PRIMARY KEY NOT NULL,
  track_id TEXT,
  size     INTEGER,
  dur_s    INTEGER,
  tail     TEXT
);
CREATE INDEX IF NOT EXISTS sync_songs_track ON sync_songs (track_id);
CREATE TABLE IF NOT EXISTS sync_ids (kind TEXT NOT NULL, gid TEXT NOT NULL, local TEXT NOT NULL, PRIMARY KEY (kind, gid));
CREATE INDEX IF NOT EXISTS sync_ids_local ON sync_ids (kind, local);
```

- **`sync_ids`:** a shared id against the local row. Its kinds are `list` (the playlist row id), `mark` (the tape_marks row id) and `seeded` (the other device's id, once the first meeting has been seeded for it). Because the mark lives in this table, a database restored from an older backup seeds again.

- **`sync_log`:** the clock is kept as two integers so that it sorts correctly. `value` is the JSON text, and SQL NULL is a tombstone. `applied = 0` means stored but not yet made real (§5.2, "Applying may wait").
- **`sync_seen`:** the vector, including this device's own highest `seq`. It is kept apart from the log so that compaction can never hand out a sequence number twice.
- **Kept outside the database:** the device id and the pair keys, which are never in a backup (the desktop's `sync.json`, readable by its owner only).

- **Setting groups** (Kayra, 9 Dec). In `sync-settings.json` a key's value is `"shared"` (always), `"local"`, or a group name. The groups are listed at the top as `"groups": ["theme","language","playing"]`; they are shared by default, and Settings › Sync on each device can keep any of them apart. Recap and the translation language are always shared.
  - **The choice:** a device's choice is its local key `sync:apart`, a JSON list of group names.
  - **While a group is apart:** the device logs no changes of its own to the group's keys, and applies no incoming `setting` entries for them. They are still stored and acknowledged like any entry.
  - **Joining again:** the device applies the latest entry it holds for each of the group's keys. If it holds none for a key, it logs its own value.
- **Shared settings.** `sync-settings.json` (the phone's file is the one copy both keep) lists every setting key with `"shared"`, `"local"` or its group. Keys that are not listed are local. Both apps' tests check that every key they define is listed.

### 5.4 Trimmed songs (`song.trim`; Kayra, 28 Dec)

A song can be given a start and an end of its own. The file is never touched: the player plays only that part of it.

- **The value.** `from` and `to` are whole milliseconds into the **file**, as it is with nothing trimmed. `from` is 0 where only the end is trimmed, and `to` is null where only the start is. A song played whole has no trim: it is logged as null, never as `{from: 0, to: null}`.
- **What counts as one.** `from` ≥ 0, and at least 1000 ms are left between `from` and `to` (or the file's end, where `to` is null). A `to` past the file's end is read as null. A trim that fails this for the file here is kept and passed on, and the song is played whole.
- **The table**, the same on both:

```sql
CREATE TABLE IF NOT EXISTS song_trims (
  track_id TEXT PRIMARY KEY NOT NULL,
  from_ms  INTEGER NOT NULL,
  to_ms    INTEGER
);
```

- **Every place on the wire is in the file's time**, trimmed or not: `pos` in `now`, `linked` and every `do`, `fade_at`, and `dur`, which stays the whole file's length. So a side that does not know of the trim, or not yet, is never sent to the wrong place. Each app turns it into the trimmed song's own time only to show it. A place before the trimmed start (`pos: 0`, a song from its beginning) is that start, in every frame. One at or past the trimmed end is the start where a song is started, and the end in a seek.
- **`now` and `linked` carry `trims`** (optional): `{"<sid>": {from, to}}` for the songs of the window that have one. While linked, the phone's `trims` is what both play by, whatever each has in its own table. For the song playing it is the trim it was started with, not one set since, and gives the remote bar its two ends.
- **`fade_at`** is reckoned from the trimmed end, and "too short to crossfade" from the trimmed length: no crossfade where either song, the one going out or the one coming in, plays for less than the crossfade and 5000 ms.
- **Lyrics, tape marks and anything else timed to the recording** stay in the file's time.
- **A listen** is judged on the trimmed length (`done`, and when a skip counts as early); `heard` is what was heard. `skips.duration_sec` is written with the trimmed length, by the receiver's own table for one received.
- **When it takes effect:** a trim changed while its song plays holds from the next time the song is started; a song repeating starts anew each time round, at `from`.
- **An entry received before the table was there** may have been marked applied: the migration that makes the table sets every `song.trim` back to waiting.
- **Backups** carry the table. Merged, the trim of the device merging stays where both have one.
- **What it does not touch:** loudness, which stays measured over the whole file; fingerprints and matching (`dur_s` is the file's); tapes, which cannot be trimmed; Piano Tiles and the DJ deck, which use the whole song for now.
- **A version from before this** ignores the kind and plays the song whole. Nothing on the wire changes for it, so the version stays 1.

## 6. Catching up

After `ready`, both sides send:

```json
{"t":"have","v":{"<device id>":<highest s held>, …}}
```

- **Sending.** Each side sends what the other lacks, oldest first, in batches of at most 500: `{"t":"ops","ops":[…]}`. Entries made by third devices are passed on too (a vector, not a pair).
- **Applying.** A batch is applied in one transaction. The receiver answers `{"t":"ack","v":{…}}` with its new vector.
- **End.** When both sides have nothing more to send, each sends `{"t":"even"}`.
- **"Sync now":** on the phone, it connects and runs this exchange. The desktop never reaches out, so its button sends `have`, what is missing and `even` again to a phone that is connected now. With none connected, it says that the phone catches up when Jukebox opens on it.
- **The open link** (phase 4, Kayra, 10 Dec). After `even` the phone stays connected while its app is in front or music plays, and closes otherwise. While the link is open, both sides send new entries as they are made: the desktop when it writes, the phone by running its diff logging every 30 s. Either side may ask the other for files over the open link. A new `have` followed by `even` from either side means "catch up again".
- **During the connection.** While the connection stays open, new local entries are sent as they are made: one `ops` frame each, with debouncing allowed, at most every 2 s.
- **First meeting.** Before the first exchange, each device turns its present state into entries once, in the order plays, lists, edits, tapes, settings, then sends them as usual. The existing backup merge rules decide what the state is.

## 7. Live features (only while the phone is open or playing)

### 7.1 Clock

- **Measuring.** `{"t":"ping","t0":<sender ms>}` is answered with `{"t":"pong","t0":…,"t1":<receive ms>,"t2":<send ms>}`.
  - With `t3` the arrival time: `offset = ((t1 − t0) + (t2 − t3)) / 2`, `rtt = (t3 − t0) − (t2 − t1)`.
  - Eight pings are sent at the start, and one every 10 s after that. The offset kept is the one from the smallest-rtt sample of the last 8.
- **Output latency.** Each side reports its own latency as `{"t":"latency","ms":<output latency, measured or the route's>}`, sent again whenever the route changes (Bluetooth on or off).

### 7.2 What is playing

```json
{"t":"now","sid":…,"pos":<ms>,"at":<sender ms when pos was true>,"playing":true,"speed":1.0,
 "queue":[sid…],"index":<i>,"title":…,"artist":…,"device":<this device's name>,
 "cover_hash":<the playing song's cover, where it has a picture of its own; optional>}
```

- **When it is sent:** on every change, and every 5 s while playing. `{"t":"now","sid":null}` means nothing is loaded.
- **`dur`** (optional, ms): how long the song playing is, so that the other side can draw a seek bar for it when it lacks the song (the phone's remote card, 11 Dec). Seeking from that bar is `do seek`.
- **`cover_hash`:** lets a receiver that lacks the song show its cover on the "Continue here" strip. It fetches the picture by hash (§8.2) and keeps it like any other picture.
- **The queue is a window:** at most 200 sids, from the current song onward, with `index` 0 (a shuffled whole library would otherwise send 10,000 sids every 5 s).
- **Elapsed time:** until the §7.1 clock is built, elapsed is `now − at` on the receiver's clock, which assumes both clocks are NTP-synced, and is never below 0.

### 7.3 Commands

`{"t":"do","what":…}` asks the other side to act. The answer is a fresh `now`, or `{"t":"no","why":…}`.

| what | fields | |
|---|---|---|
| `play` / `pause` / `next` / `previous` | | remote control |
| `seek` | `pos` | |
| `volume` | `level` 0–1 | |
| `queue.add` | `sids`, `where`: `next` / `end` | shared queue |
| `play.these` | `sids`, `index`, `pos`, `at` (ms when `pos` was true) | "Play on…": start here, from `pos` plus `now − at` (fetching included) |
| `hand.give` | | "continue there": the receiver sends its final `now`, pauses, and answers `{"t":"given","now":{…}}`. The asker then starts that song, queue and position, adding the time since `at`, and plays |
| `together` | `sid`, `pos`, `start` (asker's clock), `queue`, `index` | both at once: each side starts `sid` at `pos` when its clock reaches `start` (the receiver converts it with the offset), minus its own output latency. Seeks and pauses while together are sent as `together` again. `{"t":"do","what":"apart"}` ends it. A nudge of ±10 ms steps is local, per device |

- **Both at once, `together`** (agreed 11 Dec; it replaces the `together` row above where they differ):
  - **Clock:** the phone does all the clock work. It pings 8 times as the link opens and once every 10 s after, and keeps the offset (desktop − phone) from the smallest-rtt sample of the last 8. The desktop only answers `pong`.
  - **The frame:** `{"t":"do","what":"together","sid":…,"pos":<ms at start>,"start":<ms on the RECEIVER's clock>,"queue":[…],"index":0}`. The receiver loads sid at pos, starts at start − its own output latency, and answers `now` once playing. The phone starts its own timer at the same moment on its clock, minus its own latency.
  - **Joining what the desktop already plays** ("Play here too" on the phone's strip): the phone works out pos for a start 1.5 s ahead from the desktop's last `now`, and sends `together` with that sid and pos. The desktop keeps playing and seeks only if it is more than 40 ms from pos at start.
  - **Correction:** only the phone corrects. It compares the desktop's `now` (less its `latency`) with the position it hears, read together with its own clock, through the offset. It moves itself without a seek, by a splice of a few milliseconds in its own sound: once as the two start, when more than 12 ms apart, and after that when two `now`s in a row agree it is more than 30 ms off. A seek restarts the sound and loses about 300 ms each time, so seeking chased itself (11 Dec). The two never chase each other because only the phone moves. The desktop sends `now` as always: on change and every 5 s while playing.
  - **While together:** pause, play, seek, next and previous on either device are sent to the other as `do`, and the phone re-aligns afterwards. A different song started by hand on either side, or `do apart`, ends it.
  - **`latency`:** each side sends `{"t":"latency","ms":…}` when the link opens and whenever its audio route changes.
  - **The desktop's build** (11 Dec): its `now`'s `pos` is the sound handed to its output at `at`, so where it is heard is `pos − latency`; it is read from the player's own clock at that moment, not a quarter-second tick. A start set ahead is said with `at` in the future, the moment that `pos` is handed on. It says `latency` as the link opens and again once it moves by 15 ms or more. Asked `together` for a song it lacks, it fetches it first and then starts at once, from `pos` plus the time since `start`. While together it sends `do play` / `pause` / `seek` / `next` / `previous` for what is done there by hand, before its own `now` of the change, and does what the phone asks without sending it back. It sends `do apart` for a different song started by hand, or Play apart on its strip. It ends together by itself when the phone goes, or when the phone plays another song still 2 s later. A `no` that answers its own `do` is not shown as a failure.
- **A song the asker lacks:** it fetches the file first (§8.2), then plays from `pos` plus the time elapsed. There is no streaming for now.
- **"Continue on the computer" from the phone:** the phone sends `do play.these {sids, index, pos}`. Once the desktop's answering `now` shows it playing, the phone pauses. The desktop's "continue here" is `hand.give`, as above.
- **Handoff details** (the desktop's build, 11 Dec):
  - **`given.now` is the paused state,** with `pos` exactly where it paused and `at` that moment. The `now` sent just before `given` is the paused one too.
  - **Elapsed after `play.these`:** it includes the time spent fetching a missing song, because the asker keeps playing meanwhile. After `given` it does not, because the giver has paused.
  - **Answering:** a `no` with neither `sid` nor `hash` answers a `do`. An unknown `do` is answered with a plain `no {why}`.
  - **First `now`:** it carries `device` even when `sid` is null, and is sent once as soon as a phone connects.
  - **Matching:** a handed-over song is matched only by its sid (§4). To fetch a missing current song, its latest `song.about` must carry `path` and `size`.
  - **No `songs?` per round:** the desktop doesn't ask after each round. Auto-fetch works from the phone's song.about entries in the log, since the phone names new songs itself.
- **Handoff runs both ways.** On the phone, "Continue here" shows in the mini player and the notification while the desktop is playing; on the desktop, in the mini player and the tray.
- **The other device stops.** When playback is taken over, the giving device pauses (Kayra, 9 Dec).

### 7.4 Both devices, one control (`linked`; Kayra, 11 Dec)

Until it is let go, whatever is done on either device plays on both at the same moment. It replaces `together` from the user's side; `together` stays in the protocol as the start of a song in step, and its clock, latency and correction (§7.1, §7.3) are used unchanged.

- **Kayra's decisions:**
  - It starts from the phone player's computer button and the desktop's strip, both named "Play on both devices".
  - A start may wait as long as it needs to be in step.
  - Tapes and podcasts are left out.
  - Volume stays separate on each device. The equalizer and effects stay separate too.
- **One owner of the queue: the phone.**
  - While linked, the desktop does not change its own queue or song by itself. Every action there is sent as a `do` (below), and the phone answers with `linked`.
  - Shuffle order, autoplay's additions ("what plays next") and the next song are therefore decided in one place.
  - Only the phone corrects timing (§7.3), as now.
- **Starting:** `{"t":"do","what":"link"}`, from either side. From the desktop it carries what plays there, so that it is one frame with no race: `sids`, `index`, `pos`, `at`, `playing`.
  - From the phone: what plays on the phone goes on, and the desktop joins it.
  - From the desktop: what plays on the desktop goes on. The phone takes that song and queue (as "Play here too") and from then on owns that queue.
  - From the desktop's strip of what the phone plays, `link` carries no songs: what plays on the phone goes on, as when the phone links (the desktop's build, 11 Dec).
  - The answer is the phone's first `linked`.
- **The state:**
  - Frame: `{"t":"linked","rev":n,"sid":…,"pos":<ms>,"start":<ms on the RECEIVER's clock, or absent>,"playing":bool,"queue":[sid…],"index":0,"shuffle":bool,"repeat":"off|all|one","speed":1.0,"pitch":1.0,"fade_at":<ms into the current song where the crossfade into the next begins, or null for gapless>,"fade":{"auto_ms":…,"manual_ms":…,"pause_ms":…,"seek_ms":…,"equal_power":bool}}`.
  - When it is sent: on every change of song, queue, order, play/pause, seek or speed. Each new frame has `rev` + 1.
  - **With `start`:** load `sid` at `pos` and start when the clock reaches `start`, less your own output latency.
  - **Without `start`:** the same song plays on. Only the upcoming queue and the flags are taken.
  - **`playing:false`:** pause now, at `pos`.
- **The lead.** A manual action (a new song, next/previous, a seek, a resume) is started `start` ms ahead:
  - about 500 ms when the desktop has the song;
  - the time to fetch it when it has not. The desktop answers `{"t":"no","why":"fetching","sid":…}` at once and sends `{"t":"ready","sid":…}` once it has the file. The phone then sends a fresh `linked` with a new `start`, and both start then.
  - Natural song ends need no lead: both go on gaplessly with the same queue.
- **Prefetch.** Whichever device lacks one of the next 3 songs of the window fetches it ahead (§8.2), so that the lead stays short.
- **Speed:** `speed` and `pitch` are the music speed as two numbers (Nightcore/Slowed set both).
- **While linked the desktop turns off its own** autoplay, "what plays next", sleep timer at a song's end and repeat. It follows the window and the flags only. If the window ends before the phone's next frame, it stops there and waits.
- **What the desktop sends as `do` while linked:**
  - existing: `play` / `pause` / `seek` / `next` / `previous` / `play.these` (a new queue: sids, index, pos 0) / `queue.add`;
  - new: `queue.remove` {`index` in the window}, `queue.move` {`from`, `to`}, `shuffle` {`on`}, `repeat` {`mode`}, `speed` {`value`}.
  - The phone applies each one to its own player and answers with `linked`. The desktop does none of these locally, except that a pause may be done at once.
- **Transitions must be the same on both, or the two part for the length of a crossfade.**
  - While linked, both use the phone's settings from `fade`.
  - The curve is the phone's `FadeCurve`: with `t` in 0..1, `eased = t²(3 − 2t)`. The rising side is `eased` and the falling side is `1 − eased`, each then `sin(x·π/2)` when `equal_power`.
  - On the phone the one `equal_power` setting applies to every fade: crossfade, pressed skip, pause/resume and seek. The desktop does the same while linked.
  - **Where a crossfade begins:** `fade_at`, worked out by the phone and not by the desktop, because song lengths differ by a few ms between decoders. The phone's rule is `duration − min(auto_ms, 8000)`, and none (gapless) when:
    - the song is shorter than that plus its minimum body;
    - repeat is one;
    - the sleep timer stops at this song's end;
    - the next song is of the same album and skip-same-album is on;
    - either song is a tape.
  - The desktop begins its crossfade at `fade_at` of the song it is playing, and the phone nudges what is left.
  - The fade of a pressed skip starts at the same `start` on both.
- **A tape on either side** (started by hand, or one in the queue) ends the link: `{"t":"do","what":"unlink"}`.
- **Ending:** `{"t":"do","what":"unlink"}`, from either side, or the link dropping. Both play on, each by itself, from where they are. A link that comes back does not link them again by itself.
- **The phone's build** (11 Dec): every start, skip or seek while playing is held on the phone's player where it lands (`Together.holds`). It is let go, with its fade, at a `start` 500 ms after the `linked` that sets it is sent; 1.5 s when the phone first loads the desktop's song. A `no` `fetching` calls the start off until `ready`, or for at most 30 s. A pause is not held. A song change at a song's end is said without `start`.
- **Showing it:**
  - Each side shows a strip in the mini player's place: "Both devices · {other device}", the song, and "Let go".
  - The phone's player computer button and the desktop's strip offer "Play on both devices", or "Let go" while linked.

## 8. Files

### 8.1 Songs only on the other device

- **Asking for the list, paged.** `{"t":"songs?","from":0}` is answered with `{"t":"songs","items":[…],"next":<from of the next page>|null}`. A page holds at most 1000 items, and the list covers every song file the answerer has.
  - **An item:** `{sid, path, size, dur_s, title, artist, album?, cover_hash?, tape?}`.
  - **Where a received tape goes:** into the receiver's own tapes folder. If the path's first folder is any tapes-folder name, it is replaced with the name of the receiver's existing tapes folder. An item with `tape: true` that is not under a tapes folder is put under the receiver's tapes folder (`Tapes` if it has none).
  - **Tapes** (Kayra, 11 Dec): books and podcast episodes are listed too, with `"tape": true` (the field is absent for songs). Their `path` keeps its place under the root (`Tapes/<book>/<file>`), so they land in the receiver's tapes folder. The asker groups items with `tape: true`, or whose path's first folder is a tapes folder, under one group named Tapes, placed last. `absent:` songs stay out.
  - **Before answering:** the answerer gives every song without a sid a sid, and logs its `song.about`.
  - **Who decides:** the asker filters out what it already has, by the usual §4 matching (sid mapped, size and tail, size and duration), and shows the rest. The asker decides, not the answerer, because an asker that matched a sid never logs an about for it.
  - **Where it is shown:**
    - on the phone, a row on the paired computer's card in Settings › Sync opens a page where songs are ticked and fetched (Kayra, 10 Dec);
    - on the desktop, the same on the paired phone's row in Settings › Sync.
- **Paths.** `path` is relative to the library root, with `/` between folders. The received file is written at the **same relative path** under the receiver's library root (Kayra, 9 Dec).
  - On the desktop that root is `~/Music/Jukebox`.
  - On Android, a root under `Music/` works through MediaStore (`RELATIVE_PATH`). Otherwise there is a one-time folder permission (SAF tree).
- **When the target exists:**
  - same size, and duration within 1 s: nothing is written, and the two are matched;
  - otherwise: the file is written beside it as `name (2).ext`, then `(3)`, and so on;
  - a file the app does not own is never overwritten.

### 8.2 Transfer

- **Asking.** `{"t":"get","sid":…,"from":<byte offset>}` asks for a file. For a picture, `"hash":…` stands in place of `sid` in `get`, `chunk` and `got`, and a picture that is missing is answered with `{"t":"no","why":…,"hash":…}`.
- **Answer.** `{"t":"chunk","sid":…,"at":<offset>,"data":<base64, at most 512 KiB>}` frames, then `{"t":"got","sid":…,"size":…,"sha256":…}`.
- **`data`:** standard base64, padded (RFC 4648 §4). A receiver reads either alphabet, padded or not (11 Dec: the desktop first sent the URL-safe one).
- **One file at a time per link:** the asker asks for the next file after `got`. A song that cannot be sent is answered with `{"t":"no","sid":…,"why":…}`.
- **Writing.** The receiver writes to `<name>.part`, checks the hash, then renames.
- **Binding.** Once the file is in place (§8.1 paths and collisions), the receiver binds the sid to the new local song in `sync_songs` and applies the entries waiting for it: plays, lists, hearts, edits.
- **Resuming.** A dropped transfer resumes with `from` = the bytes already held.

### 8.2b Fetching by itself (Kayra, 11 Dec)

- **The setting:** each device has the local key `sync:autoFetch`, which is on unless it is `"false"`. It is shown in Settings › Sync as "Bring new songs by themselves".
- **When it is on,** a device fetches by itself, over the open link and one at a time as in §8.2, every song or tape of the other device that is **new since they first met**: one whose latest `song.about` has an `added` later than the first meeting. An about without `added` is never fetched by itself.
  - **Not the about's clock:** devices name their songs lazily (on a first play, a list, a heart, or while answering `songs?`), so an about's clock says nothing about when the song came. Going by the clock would have pulled the whole library (the phone's review, 11 Dec).
  - **The first meeting's time:** kept per device under the local key `sync:met:<device id>`. It is written when the first meeting is seeded; for a device paired before this rule, at its next meeting, as "now".
- **Not fetched by themselves:** songs both devices had before they met; those stay on the "only on the other device" page, to be ticked by hand. A file that has failed twice is also left to the page.
- **When it is off:** only the page, as before.
- **Clocks:** `sync:met:*` is plain milliseconds. `added` is the sender's clock and `met` the receiver's, so a large gap between the devices' clocks moves what counts as new.

### 8.3 Streaming without copying

`play.these` / `hand.give` may name a song the device lacks. The device then plays it straight from `get` frames into memory, and keeps nothing afterwards.

## 9. Other approved extras

- **Desktop downloads for the phone.**
  - Ask: `{"t":"do","what":"fetch","url":…,"as":"audio"}`.
  - The desktop answers `{"t":"job","id":…,"state":…,"percent":…}` as the download runs.
  - When the download is done, it adds a `song.about` op and the phone receives the file like any other (§8).
- **Nightly backup.** The phone's backup zip goes as a file of kind `backup` (`{"t":"get","backup":<date>}`, sent by the phone after a `{"t":"offer","backup":<date>,"size":…}`). It is kept on the desktop in `<data dir>/phone-backups/`, the last 14 of them.
- **Stats and Recap of both devices:** these come from the `play` ops.
- **Shared caches:** the `cache.*` kinds. Pictures travel as files by hash.

## 10. Errors and limits

- A frame that is too big, a frame that fails to open, or a malformed `hi` ends the connection.
- A JSON object that cannot be read is answered with `{"t":"bad","why":…}` and skipped.
- Nothing is applied from an `ops` batch that has a gap in `s`. The receiver re-sends `have` and the sender starts again from there.
