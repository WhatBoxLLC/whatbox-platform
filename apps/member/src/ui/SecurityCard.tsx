// Settings > Sign-in and security: an optional password, passkeys (Face ID, fingerprint) on the web,
// and the devices that are signed in. The emailed code always works as well.
import { ApiError, PASSWORD_MIN, type SecurityInfo } from '@whatbox/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { createPasskey, passkeyDeviceName, passkeysSupported } from '../lib/passkey';
import { useSession } from '../lib/session';
import { Btn, Card, ErrorText, Field, H, Icon, Notice, relTime, Txt, useTheme } from './kit';

const METHOD: Record<string, string> = { code: 'emailed code', password: 'password', passkey: 'passkey', apple: 'Apple', google: 'Google' };
const message = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.');

/** Loads the member's sign-in options and runs changes, asking them to confirm it's them first when needed. */
export function useSecurity() {
  const { api } = useSession();
  const [sec, setSec] = useState<SecurityInfo | null>(null);
  const [confirming, setConfirming] = useState<null | (() => Promise<void>)>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const reload = useCallback(() => api.security().then(setSec).catch((e) => setError(message(e))), [api]);
  useEffect(() => { reload(); }, [reload]);

  async function run(key: string, fn: () => Promise<SecurityInfo | null | void>): Promise<boolean> {
    setBusy(key); setError(null);
    try {
      const r = await fn();
      if (r) setSec(r);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'reauth_needed') setConfirming(() => async () => { await run(key, fn); });
      else setError(message(e));
      return false;
    } finally { setBusy(null); }
  }
  return { sec, reload, run, busy, error, setError, confirming, setConfirming };
}

/** "Confirm it's you": a code to their email, or their current password. Then the change it was for runs again. */
export function ConfirmIdentity({ hasPassword, onDone, onCancel }: { hasPassword: boolean; onDone: () => Promise<void>; onCancel: () => void }) {
  const { api } = useSession();
  const [sent, setSent] = useState<{ challengeId: string; sentTo: string; devCode?: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  return (
    <Notice tone="info" icon="shield" title="First, confirm it's you">
      <View style={{ gap: 10, marginTop: 6 }}>
        {!sent ? (
          <>
            <Txt size={14}>This keeps anyone who picks up your unlocked phone from changing how you sign in.</Txt>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Btn size="sm" label="Email me a code" busy={busy} onPress={() => go(async () => setSent(await api.reauthStart()))} />
              <Btn size="sm" kind="ghost" label="Cancel" onPress={onCancel} />
            </View>
            {hasPassword ? (
              <View style={{ gap: 8 }}>
                <Field label="Or enter your current password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
                <Btn size="sm" kind="secondary" label="Confirm" style={{ alignSelf: 'flex-start' }} disabled={!password} onPress={() => go(async () => { await api.reauth({ password }); await onDone(); })} />
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Txt size={14}>{sent.devCode ? `Prototype: your code is ${sent.devCode}.` : `We sent a 6-digit code to ${sent.sentTo}.`}</Txt>
            <Field label="6-digit code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn size="sm" label="Confirm" busy={busy} disabled={code.length !== 6} onPress={() => go(async () => { await api.reauth({ challengeId: sent.challengeId, code }); await onDone(); })} />
              <Btn size="sm" kind="ghost" label="Cancel" onPress={onCancel} />
            </View>
          </>
        )}
        <ErrorText error={error} />
      </View>
    </Notice>
  );
}

export function PasswordForm({ hasPassword, busy, onSave, onCancel }: { hasPassword: boolean; busy: boolean; onSave: (pw: string) => Promise<boolean>; onCancel?: () => void }) {
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: 10 }}>
      <Field label={hasPassword ? 'New password' : 'Password'} value={pw} onChangeText={setPw} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword"
        hint={`At least ${PASSWORD_MIN} characters. A short phrase like "blue kettle sings" is strong and easy to remember.`} />
      <Field label="Type it again" value={again} onChangeText={setAgain} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" label={hasPassword ? 'Change password' : 'Save password'} busy={busy} onPress={async () => {
          setError(null);
          if (pw !== again) { setError("Those two don't match."); return; }
          if (await onSave(pw)) { setPw(''); setAgain(''); }
        }} />
        <Btn size="sm" kind="ghost" icon={show ? 'eyeOff' : 'eye'} label={show ? 'Hide' : 'Show'} onPress={() => setShow(!show)} />
        {onCancel ? <Btn size="sm" kind="ghost" label="Cancel" onPress={onCancel} /> : null}
      </View>
    </View>
  );
}

export async function addPasskeyFlow(api: ReturnType<typeof useSession>['api']): Promise<SecurityInfo | null> {
  const o = await api.passkeyRegisterOptions();
  const response = await createPasskey(o.options);
  if (!response) return null; // closed the prompt
  return api.addPasskey(o.ticket, response, passkeyDeviceName());
}

export function SecurityCard() {
  const { api, signOut } = useSession();
  const t = useTheme();
  const s = useSecurity();
  const [editPw, setEditPw] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const sec = s.sec;
  if (!sec) return <Card><H size={18} level={2}>Sign-in and security</H><ErrorText error={s.error} /></Card>;
  const canPasskey = sec.passkeysAvailable && passkeysSupported();
  const others = sec.devices.filter((d) => !d.current);
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: t.line, flexWrap: 'wrap' as const };

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <H size={18} level={2}>Sign-in and security</H>
        <Txt sub size={14}>You stay signed in on your own devices for 90 days after you last use them. A code to your email always works too.</Txt>
      </View>
      {s.confirming ? (
        <ConfirmIdentity hasPassword={sec.hasPassword} onCancel={() => s.setConfirming(null)} onDone={async () => { const again = s.confirming!; s.setConfirming(null); await again(); }} />
      ) : null}
      {note ? <Notice tone="success" icon="check">{note}</Notice> : null}
      <ErrorText error={s.error} />

      <View style={{ gap: 8 }}>
        <Txt bold>Face ID or fingerprint</Txt>
        {Platform.OS !== 'web' ? (
          <Txt sub size={14}>You stay signed in to the app. Passkeys for the app are coming; for now you can add one on the website.</Txt>
        ) : !sec.passkeysAvailable ? (
          <Txt sub size={14}>Not available in this preview.</Txt>
        ) : !canPasskey ? (
          <Txt sub size={14}>This browser doesn't support passkeys. Try Safari, Chrome or Edge.</Txt>
        ) : (
          <Txt sub size={14}>Sign in with your face, fingerprint or device PIN instead of a code. Nothing about your face or finger leaves your device.</Txt>
        )}
        {sec.passkeys.map((p) => (
          <View key={p.id} style={row}>
            <Icon name="key" size={20} color={t.accent} />
            <View style={{ flex: 1, minWidth: 160 }}>
              <Txt bold size={15}>{p.name}</Txt>
              <Txt sub size={13}>Added {relTime(p.createdAt)}{p.lastUsedAt ? ` · last used ${relTime(p.lastUsedAt)}` : ''}</Txt>
            </View>
            <Btn size="sm" kind="secondary" label="Remove" busy={s.busy === 'rm' + p.id} onPress={() => s.run('rm' + p.id, () => api.removePasskey(p.id))} />
          </View>
        ))}
        {canPasskey ? (
          <Btn size="sm" icon="plus" label={sec.passkeys.length ? 'Add another device' : 'Set up Face ID or fingerprint'} style={{ alignSelf: 'flex-start' }} busy={s.busy === 'passkey'}
            onPress={async () => { setNote(null); if (await s.run('passkey', () => addPasskeyFlow(api))) s.reload(); }} />
        ) : null}
      </View>

      <View style={{ gap: 8, borderTopWidth: 1, borderColor: t.line, paddingTop: 14 }}>
        <Txt bold>Password</Txt>
        <Txt sub size={14}>{sec.hasPassword ? `You can sign in with your email and password${sec.passwordSetAt ? ` (set ${relTime(sec.passwordSetAt)})` : ''}.` : 'Optional. Sign in with your email and a password instead of waiting for a code.'}</Txt>
        {editPw || !sec.hasPassword ? (
          editPw ? (
            <PasswordForm hasPassword={sec.hasPassword} busy={s.busy === 'pw'} onCancel={() => setEditPw(false)} onSave={async (pw) => {
              setNote(null);
              const had = sec.hasPassword;
              const ok = await s.run('pw', () => api.setPassword(pw));
              if (ok) { setEditPw(false); setNote(had ? 'Password changed. Your other devices were signed out.' : 'Password saved.'); }
              return ok;
            }} />
          ) : <Btn size="sm" kind="secondary" icon="lock" label="Add a password" style={{ alignSelf: 'flex-start' }} onPress={() => setEditPw(true)} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" kind="secondary" label="Change password" onPress={() => setEditPw(true)} />
            <Btn size="sm" kind="ghost" label="Remove password" busy={s.busy === 'rmpw'} onPress={() => s.run('rmpw', () => api.removePassword())} />
          </View>
        )}
      </View>

      <View style={{ gap: 4, borderTopWidth: 1, borderColor: t.line, paddingTop: 14 }}>
        <Txt bold>Where you're signed in</Txt>
        {sec.devices.map((d) => (
          <View key={d.id || d.device} style={row}>
            <Icon name={/app|iPhone|Android/.test(d.device) ? 'phone' : 'globe'} size={20} color={t.sub} />
            <View style={{ flex: 1, minWidth: 160 }}>
              <Txt bold size={15}>{d.device}{d.current ? ' (this device)' : ''}</Txt>
              <Txt sub size={13}>{[d.method ? `Signed in with ${METHOD[d.method] ?? d.method}` : null, d.lastUsedAt ? `active ${relTime(d.lastUsedAt)}` : null].filter(Boolean).join(' · ') || 'Signed in earlier'}</Txt>
            </View>
            {!d.current && d.id ? <Btn size="sm" kind="secondary" label="Sign out" busy={s.busy === 'dev' + d.id} onPress={() => s.run('dev' + d.id, () => api.signOutDevice(d.id))} /> : null}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {others.length ? <Btn size="sm" kind="secondary" label="Sign out all other devices" busy={s.busy === 'others'} onPress={() => s.run('others', () => api.signOutOthers())} /> : null}
          <Btn size="sm" kind="danger" icon="logout" label="Sign out everywhere" onPress={async () => { await signOut({ everywhere: true }); router.replace('/'); }} />
        </View>
        <Txt sub size={13}>Lost a phone, or used a shared computer? Sign out everywhere, then sign back in here.</Txt>
      </View>
    </Card>
  );
}
