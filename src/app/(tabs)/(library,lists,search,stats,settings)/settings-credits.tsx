import { View } from 'react-native';

import { Text } from '../../../components/settings/Find';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { CREDITS } from '../../../lib/about/credits';
import { useT } from '../../../lib/i18n/index';
import { openLink } from '../../../lib/ui/openLink';

/**
 * Settings › Credits: what the app carries that others made -- the
 * photographs behind the themes, and whatever comes after them from outside
 * (28 Nov, Kayra) -- each with who made it, where it is from and its
 * licence, and its page there a touch away. The list is `about/credits.ts`.
 */
export default function CreditsScreen() {
  const t = useT();
  const rows = useRows();
  const said = t.settings.credits;
  return (
    <SettingsPage>
      <Text style={rows.aside}>{said.note}</Text>
      <View style={rows.card}>
        {CREDITS.map((credit, at) => (
          <View key={credit.use}>
            {at > 0 ? <View style={rows.rule} /> : null}
            <LinkRow
              title={said.uses[credit.use]}
              value={said.licences[credit.licence]}
              hint={[credit.work ? `“${credit.work}”` : null, credit.by, credit.from ?? said.friend, credit.changed ? said.edited : null]
                .filter(Boolean)
                .join(' · ')}
              // A row with a page to open; a friend's photograph has none, and is only said.
              onPress={credit.url ? () => openLink(credit.url as string) : undefined}
            />
          </View>
        ))}
      </View>
    </SettingsPage>
  );
}
