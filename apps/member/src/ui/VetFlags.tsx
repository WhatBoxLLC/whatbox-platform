// Vetting hints on a group join request (group-vetting.ts): one line per hint, worst first.
// Organizers see the same lines as site admins; none of them carry emails, IPs or admin detail.
import type { VetFlag, VetTone } from '@whatbox/core';
import { View } from 'react-native';
import { Icon, Txt, type IconName } from './kit';

const LOOK: Record<VetTone, { bg: string; ink: string; icon: IconName }> = {
  alert: { bg: '#FBE9E7', ink: '#A12B1E', icon: 'flag' },
  warn: { bg: '#FFF3D6', ink: '#7A5200', icon: 'eye' },
  good: { bg: '#E7F3EB', ink: '#23663F', icon: 'check' },
};

export function VetFlags({ flags, compact }: { flags: VetFlag[]; compact?: boolean }) {
  if (!flags.length) return null;
  return (
    <View style={{ gap: 6 }} accessibilityLabel="Things to check before letting them in">
      {flags.map((f) => {
        const l = LOOK[f.tone];
        return (
          <View key={f.code} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: l.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: compact ? 5 : 7 }}>
            <View style={{ paddingTop: 2 }}><Icon name={l.icon} size={16} color={l.ink} stroke={2.4} /></View>
            <Txt size={compact ? 13 : 14} color={l.ink} style={{ flex: 1 }}>
              <Txt bold size={compact ? 13 : 14} color={l.ink}>{f.label}. </Txt>{f.text}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

/** One line for the top of the requests list, so the volunteers know what the colors mean. */
export const VET_LEGEND = 'Red means likely not who they say, yellow is worth a question, green is good news. These are hints, not proof: you decide.';
