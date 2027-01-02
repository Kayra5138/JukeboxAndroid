import { useCallback, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Button } from '../../../components/Button';
import { ConfirmSheet } from '../../../components/ConfirmSheet';
import { Note } from '../../../components/Note';
import { PageNote } from '../../../components/Page';
import { Text } from '../../../components/settings/Find';
import { LinkRow, Rule, SectionLabel, SettingsPage, SwitchRow, useRows } from '../../../components/settings/rows';
import { TextPrompt } from '../../../components/TextPrompt';
import { useT } from '../../../lib/i18n/index';
import { syncNative, whyOf, type Found, type Paired, type SyncWhy } from '../../../lib/sync/native';
import { scheduleSyncs } from '../../../lib/sync/background';
import { autoFetch, songsThere } from '../../../lib/sync/files';
import { apartNow, apartWatched, setGroupApart } from '../../../lib/sync/here';
import { syncNow } from '../../../lib/sync/session';
import { SPACE } from '../../../lib/theme/measures';
import { tell } from '../../../lib/ui/undo';

/** What is being asked by hand: the pairing code with the computer's address (one found, to start with), or a paired computer's new address. */
type Asking = { what: 'code'; address: string } | { what: 'moved'; id: string; now: string };

/** A failure, said where it happened (the pairing, or a paired computer's id) until the next try: too long for a snack's one line. */
type Failed = { where: string; text: string };

/**
 * Settings › Sync (9 Dec, Kayra: under Language, by itself): this phone and
 * Jukebox on a computer kept in step over the home network
 * (docs/sync-protocol.md). The computers paired with it, each with when it
 * last synced, its address and Sync now; pairing with another, by the
 * camera reading its QR or by its code typed in with its address, which the
 * computers found on the network fill in; and this phone's name as the
 * computer shows it.
 */
export default function SyncSettingsScreen() {
  const t = useT();
  const rows = useRows();
  const [paired, setPaired] = useState<Paired[]>(() => syncNative?.syncPaired() ?? []);
  const [found, setFound] = useState<Found[]>([]);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [unpairing, setUnpairing] = useState<Paired | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const me = syncNative?.syncMe();
  const apart = useSyncExternalStore(apartWatched.subscribe, apartNow);
  const there = useSyncExternalStore(songsThere.subscribe, songsThere.get);
  const bringing = autoFetch.useOn();
  const sizeOf = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1024 ? t.space.gigabytes(mb / 1024) : t.space.megabytes(mb);
  };
  // A computer already paired is not offered for pairing again.
  const others = found.filter((device) => !paired.some((one) => one.id === device.id));

  // Computers announcing themselves, looked for while the page is in front.
  useFocusEffect(
    useCallback(() => {
      const native = syncNative;
      if (!native) return;
      const heard = native.addListener('onSyncFound', (event) => setFound(event.devices));
      native.syncFind(true);
      setPaired(native.syncPaired());
      return () => {
        heard.remove();
        native.syncFind(false);
      };
    }, [])
  );

  const why = (said: SyncWhy) =>
    ({
      code: t.sync.whyCode,
      address: t.sync.whyAddress,
      unreachable: t.sync.whyUnreachable,
      greeting: t.sync.whyOther,
      pairing: t.sync.whyPairing,
      unpaired: t.sync.whyUnpaired,
      version: t.sync.whyVersion,
      ready: t.sync.whyOther,
      'too big': t.sync.whyOther,
    })[said];

  // A success said at the foot, a failure beside what failed; the screen busy meanwhile.
  const pair = (text: string, address: string | null) => {
    const native = syncNative;
    if (!native) return;
    setBusy('pair');
    setFailed(null);
    void native
      .syncPairAsync(text, address)
      .then((device) => {
        tell(t.sync.pairedWith(device.name));
        setPaired(native.syncPaired());
        void scheduleSyncs();
      })
      .catch((error: unknown) => setFailed({ where: 'pair', text: why(whyOf(error)) }))
      .then(() => setBusy(null));
  };

  const scan = () => {
    void syncNative
      ?.syncScanAsync(t.sync.scanPrompt)
      .catch(() => null)
      .then((text) => {
        if (text) pair(text, null);
      });
  };

  const syncWith = (device: Paired) => {
    setBusy(device.id);
    setFailed(null);
    void syncNow(device.id)
      .then(() => tell(t.sync.synced))
      .catch((error: unknown) => {
        const said = (error as Error).message;
        setFailed({ where: device.id, text: why(said === 'closed' || said === 'dropped' || said === 'timeout' ? 'ready' : whyOf(error)) });
      })
      .then(() => {
        setBusy(null);
        setPaired(syncNative?.syncPaired() ?? []);
      });
  };

  if (!syncNative) return <SettingsPage>{null}</SettingsPage>;

  return (
    <SettingsPage
      sheets={
        <>
          {/* The code and the address together, tried as one (9 Dec, Kayra). */}
          <TextPrompt
            page
            visible={asking?.what === 'code'}
            heading={paired.length > 0 ? t.sync.pairAnother : t.sync.pairSection}
            name={t.sync.codeHeading}
            hint={t.sync.codeHint}
            // One block of ten, as the computer shows it (9 Dec, Kayra); a dash or spaces typed are still dropped.
            placeholder="XXXXXXXXXX"
            maxLength={10}
            // The example is under the box and not in it: in the glass themes one in it read as an address already typed (31 Dec).
            also={{
              name: t.sync.addressHeading,
              hint: t.sync.addressHint,
              initial: asking?.what === 'code' ? asking.address : '',
            }}
            confirmLabel={t.sync.pair}
            onSubmit={(code, address) => {
              setAsking(null);
              pair(code, address);
            }}
            onClose={() => setAsking(null)}
          />
          <TextPrompt
            page
            visible={asking?.what === 'moved'}
            heading={t.sync.addressHeading}
            hint={t.sync.addressHint}
            initial={asking?.what === 'moved' ? asking.now : ''}
            onSubmit={(address) => {
              if (asking?.what !== 'moved') return;
              if (moveTo(asking.id, address)) setPaired(syncNative?.syncPaired() ?? []);
              else setFailed({ where: asking.id, text: t.sync.whyAddress });
              setAsking(null);
            }}
            onClose={() => setAsking(null)}
          />
          <ConfirmSheet
            visible={unpairing != null}
            title={t.sync.unpairQuestion(unpairing?.name ?? '')}
            body={t.sync.unpairBody}
            confirmLabel={t.sync.unpair}
            danger
            onConfirm={() => {
              if (unpairing) syncNative?.syncForget(unpairing.id);
              setUnpairing(null);
              setPaired(syncNative?.syncPaired() ?? []);
              void scheduleSyncs();
            }}
            onCancel={() => setUnpairing(null)}
          />
        </>
      }>
      <PageNote>{t.sync.intro}</PageNote>

      {paired.length > 0 ? <SectionLabel>{t.sync.pairedSection}</SectionLabel> : null}
      {paired.map((device) => (
        <View key={device.id} style={rows.card}>
          <View style={rows.row}>
            <View style={rows.line}>
              <Text style={rows.title}>{device.name}</Text>
            </View>
            <Text style={rows.muted}>
              {device.lastSync > 0 ? t.sync.lastSync(t.format.dateTime(new Date(device.lastSync))) : t.sync.never}
            </Text>
          </View>
          <Rule />
          {/* The computer's songs this phone lacks, to tick and get (10 Dec, Kayra): counted once they have been asked for. */}
          <LinkRow
            title={t.sync.onComputer}
            value={there?.state === 'known' ? t.space.groupSize(there.songs.length, sizeOf(there.songs.reduce((sum, song) => sum + song.size, 0))) : null}
            href={`/settings-sync-songs?id=${encodeURIComponent(device.id)}`}
          />
          <Rule />
          {/* The computer's new songs and tapes by themselves (11 Dec, Kayra): on unless turned off. */}
          <SwitchRow title={t.sync.autoFetch} hint={t.sync.autoFetchHint} value={bringing} onChange={autoFetch.set} />
          <Rule />
          <LinkRow
            title={t.sync.address}
            value={device.addresses[0] ?? null}
            onPress={() => setAsking({ what: 'moved', id: device.id, now: device.addresses[0] ?? '' })}
          />
          <Rule />
          <View style={[rows.row, styles.actions]}>
            <Button
              size="small"
              label={busy === device.id ? t.sync.syncing : t.sync.syncNow}
              busy={busy === device.id}
              disabled={busy != null && busy !== device.id}
              onPress={() => syncWith(device)}
            />
            <Button kind="secondary" size="small" label={t.sync.unpair} onPress={() => setUnpairing(device)} />
          </View>
          {failed?.where === device.id ? (
            <View style={rows.row}>
              <Note tone="bad">{failed.text}</Note>
            </View>
          ) : null}
        </View>
      ))}

      {/* Paired already: another computer can be paired besides, each synced by itself. */}
      {/* Shared unless turned off here, each group by itself (9 Dec, Kayra). */}
      {paired.length > 0 ? (
        <>
          <SectionLabel>{t.sync.sharedSection}</SectionLabel>
          <View style={rows.card}>
            {(
              [
                ['theme', t.sync.shareTheme],
                ['language', t.sync.shareLanguage],
                ['playing', t.sync.sharePlaying],
              ] as const
            ).map(([group, title], at) => (
              <View key={group}>
                {at > 0 ? <Rule /> : null}
                <SwitchRow title={title} value={!apart.includes(group)} onChange={(on) => setGroupApart(group, !on)} />
              </View>
            ))}
          </View>
          <Text style={rows.aside}>{t.sync.sharedNote}</Text>
        </>
      ) : null}

      <SectionLabel after={paired.length > 0}>{paired.length > 0 ? t.sync.pairAnother : t.sync.pairSection}</SectionLabel>
      <View style={rows.card}>
        <View style={[rows.row, styles.actions]}>
          <Button size="small" label={t.sync.scan} busy={busy === 'pair'} disabled={busy != null} onPress={scan} />
          <Button kind="secondary" size="small" label={t.sync.typeCode} disabled={busy != null} onPress={() => setAsking({ what: 'code', address: found[0]?.address ?? '' })} />
        </View>
        {failed?.where === 'pair' ? (
          <View style={rows.row}>
            <Note tone="bad">{failed.text}</Note>
          </View>
        ) : null}
        {others.length > 0 ? (
          <>
            <Rule />
            {others.map((device) => (
              // A computer heard on the network: its code typed in, its address already known.
              <LinkRow key={device.id} title={device.name} value={device.address} onPress={() => setAsking({ what: 'code', address: device.address })} />
            ))}
          </>
        ) : null}
      </View>
      {others.length > 0 ? <Text style={rows.aside}>{t.sync.foundSection}</Text> : null}

      {me ? (
        <>
          <SectionLabel>{t.sync.thisPhone}</SectionLabel>
          <View style={rows.card}>
            <View style={rows.row}>
              <Text style={rows.title}>{me.name}</Text>
            </View>
          </View>
        </>
      ) : null}
    </SettingsPage>
  );
}

/** A paired computer's address typed by hand, tried first from now on; false where it is not an address. */
function moveTo(id: string, address: string): boolean {
  const native = syncNative;
  if (!native) return false;
  try {
    native.syncAddress(id, address);
    return true;
  } catch {
    return false;
  }
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: SPACE.s, flexWrap: 'wrap' },
});
