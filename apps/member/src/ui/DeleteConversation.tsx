import { ApiError } from '@whatbox/core';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { Btn, ErrorText, Txt, useTheme } from './kit';

/** "Delete this conversation?" shown under the inbox row or the conversation's menu. Clears my inbox only. */
export function DeleteConversation({ otherId, name, onDeleted, onCancel }: { otherId: string; name: string; onDeleted: () => void; onCancel: () => void }) {
  const { api, refreshUnread } = useSession();
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    setBusy(true); setError(null);
    try { await api.deleteConversation(otherId); refreshUnread(); onDeleted(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete the conversation. Please try again.'); setBusy(false); }
  }
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: t.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line, padding: 16, gap: 8 }}>
      <Txt bold>Delete your conversation with {name}?</Txt>
      <Txt size={14}>It will be gone from your messages for good. {name} keeps their copy and won't be told, and can still write to you unless you block them.</Txt>
      <Txt sub size={13}>We keep a private copy for safety and legal reasons. Other members can't see that it exists.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn size="sm" kind="danger" label="Delete conversation" busy={busy} onPress={remove} />
        <Btn size="sm" kind="secondary" label="Cancel" disabled={busy} onPress={onCancel} />
      </View>
      <ErrorText error={error} />
    </View>
  );
}
