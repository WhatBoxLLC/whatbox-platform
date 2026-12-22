import { ApiError, type ConversationView } from '@whatbox/core';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { Btn, ErrorText, Txt, useTheme } from './kit';

/** Above the message box: says whether contact details typed in this conversation are hidden, with the button to share
 *  them (explained first) or stop sharing. */
export function ShareContact({ otherId, name, shared, open, setOpen, onChange }: {
  otherId: string; name: string; shared: ConversationView['contactShared']; open: boolean; setOpen: (v: boolean) => void; onChange: (c: ConversationView) => void;
}) {
  const { api } = useSession();
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function change(on: boolean) {
    setBusy(true); setError(null);
    try { onChange(await (on ? api.shareContact(otherId) : api.stopSharingContact(otherId))); setOpen(false); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'That did not work. Please try again.'); }
    finally { setBusy(false); }
  }

  if (open && !shared.me) {
    return (
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: t.accentSoft, borderRadius: 12, padding: 12, gap: 8 }}>
        <Txt bold>Share contact info with {name}?</Txt>
        <Txt size={14}>
          {shared.them
            ? `${name} is already sharing, so phone numbers, emails, links and usernames either of you typed in this conversation will show right away, including in earlier messages.`
            : `Once ${name} shares too, phone numbers, emails, links and usernames either of you typed in this conversation will show, including in earlier messages. ${name} will see that you're ready to share.`}
        </Txt>
        <Txt sub size={13}>This doesn't send your sign-in email or phone number. You can stop sharing any time.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn size="sm" label="Share contact info" busy={busy} onPress={() => change(true)} />
          <Btn size="sm" kind="secondary" label="Not now" disabled={busy} onPress={() => { setOpen(false); setError(null); }} />
        </View>
        <ErrorText error={error} />
      </View>
    );
  }

  const text = shared.me && shared.them ? `You and ${name} are sharing contact info, so phone numbers, emails and links show here.`
    : shared.me ? `You're ready to share contact info. It shows once ${name} shares too.`
    : shared.them ? `${name} is ready to share contact info. It shows once you share too.`
    : 'Phone numbers, emails and links stay hidden until you both tap Share contact info.';
  return (
    <View style={{ gap: 4 }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt sub={!shared.them || shared.me} size={13} style={{ flex: 1 }}>{text}</Txt>
        {shared.me
          ? <Btn size="sm" kind="secondary" label="Stop sharing" busy={busy} onPress={() => change(false)} />
          : <Btn size="sm" kind={shared.them ? 'primary' : 'soft'} label={shared.them ? 'Share mine too' : 'Share contact info'} onPress={() => { setError(null); setOpen(true); }} />}
      </View>
      <ErrorText error={error} />
    </View>
  );
}
