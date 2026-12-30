import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../Button';
import { Note } from '../Note';
import { useT } from '../../lib/i18n/index';
import { useShared } from './styles';

/**
 * The top of a details tab that can look a song up: Look up and Save side by
 * side, what came of the last of them under the pair, and what each does
 * under that (4 Dec, Kayra: the answer and Save were at the foot, under every
 * field, and a lookup's result was out of sight). Where Save is is where the
 * answer is read, so both are up here together.
 */
export function LookUpBar({
  looking,
  onLookUp,
  onSave,
  canSave = true,
  note,
  hints,
  after,
}: {
  looking: boolean;
  onLookUp: () => void;
  onSave: () => void;
  canSave?: boolean;
  /** What the last lookup or save came to, and whether it went wrong. */
  note: { text: string; bad?: boolean } | null;
  /** What looking up and saving do, each a line under the answer. */
  hints: readonly string[];
  /** Anything more to do beside saving, under the lines: giving back what was edited by hand. */
  after?: ReactNode;
}) {
  const t = useT();
  const shared = useShared();
  return (
    <>
      <View style={shared.actions}>
        <Button label={t.details.lookUp} busy={looking} style={shared.half} onPress={onLookUp} />
        <Button label={t.common.save} disabled={!canSave} style={shared.half} onPress={onSave} />
      </View>
      {note ? <Note tone={note.bad ? 'bad' : 'good'}>{note.text}</Note> : null}
      {hints.map((hint) => (
        <Text key={hint} style={shared.hint}>
          {hint}
        </Text>
      ))}
      {after}
    </>
  );
}
