// WhatBox Platform Admin: every owner account (WhatBox's own first, then customers) with its sites,
// usage, monthly estimate and owner logins; adding sites and accounts, domains, suspend and licensing.
// WhatBoxAiPanel is the shared WhatBox AI photo service, its own item in the admin menu.
// Only platform admins reach these; the API checks again.
import {
  ApiError, countryName, DEFAULT_HIGH_RISK_COUNTRIES, type AdminApi, type AdminUser, type AiCallerRow, type AiOverview, type PlatformAccountRow, type PlatformOverview, type PlatformSiteRow, type SiteMode, type UsageKind,
} from '@whatbox/core';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { AuditList } from './AuditList';
import { Badge, Btn, Card, Check, ChipPicker, ErrorText, Field, H, Loading, Notice, Toggle, Txt, useTheme } from './kit';

const USAGE: { kind: UsageKind; label: string; unit: string }[] = [
  { kind: 'email', label: 'Emails', unit: 'email' },
  { kind: 'sms', label: 'Texts', unit: 'text' },
  { kind: 'storage_mb', label: 'Photo MB', unit: 'MB' },
  { kind: 'ai_screen', label: 'AI checks', unit: 'check' },
  { kind: 'ai_photo', label: 'Photo AI checks', unit: 'photo' },
  { kind: 'id_check', label: 'ID checks', unit: 'check' },
];
const money = (c: number) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function shiftMonth(m: string, by: number) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}
const monthName = (m: string) => new Date(m + '-15T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function PlatformPanel({ api, onSitesChanged }: { api: AdminApi; onSitesChanged: () => void }) {
  const [month, setMonth] = useState<string | undefined>();
  const [ov, setOv] = useState<PlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { try { setOv(await api.platform(month)); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load.'); } }, [api, month]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn: () => Promise<unknown>, sitesChanged = false) => {
    setError(null);
    try { await fn(); await load(); if (sitesChanged) onSitesChanged(); return true; } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong.'); return false; }
  };
  if (!ov) return error ? <ErrorText error={error} /> : <Loading />;
  const now = new Date().toISOString().slice(0, 7);
  const customers = ov.accounts.filter((a) => !a.builtIn);
  const unassigned = ov.sites.filter((s) => !ov.accounts.some((a) => a.id === s.accountId));
  const total = ov.sites.reduce((a, s) => a + s.estimateCents, 0);

  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Btn size="sm" kind="secondary" label="‹ Earlier" onPress={() => setMonth(shiftMonth(ov.month, -1))} />
        <Txt bold size={16}>{monthName(ov.month)}</Txt>
        {ov.month < now ? <Btn size="sm" kind="secondary" label="Later ›" onPress={() => setMonth(shiftMonth(ov.month, 1))} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <Tile label="Sites" value={String(ov.sites.length)} />
        <Tile label="Members, all sites" value={ov.sites.reduce((a, s) => a + s.members, 0).toLocaleString()} />
        <Tile label="Owner accounts" value={String(customers.length)} />
        <Tile label={ov.month === now ? 'Billing so far' : 'Billed'} value={money(total)} />
      </View>
      <ErrorText error={error} />

      <H size={20} level={2}>Owner accounts</H>
      <Txt sub size={14}>Each owner account is a business with its own sites and owner logins. Owners only ever see their own account's sites. WhatBox's own sites are free.</Txt>
      {ov.accounts.map((a) => <AccountSection key={a.id} api={api} ov={ov} account={a} run={run} />)}
      {unassigned.length ? (
        <Card style={{ gap: 10 }}>
          <H size={18} level={3}>No owner account yet</H>
          <Txt sub size={14}>Open a site and pick its owner account.</Txt>
          {unassigned.map((s) => <SiteRow key={s.id} api={api} s={s} ov={ov} run={run} />)}
        </Card>
      ) : null}
      <NewAccount api={api} run={run} />

      <Txt sub size={13}>{`WhatBox staff with full access to every account: ${ov.owners.filter((o) => o.role === 'platform').map((s) => s.email).join(', ')}. Owners sign in with a code sent to their email.`}</Txt>

      <AuditList api={api} siteNames={Object.fromEntries(ov.sites.map((s) => [s.id, s.name]))} refreshKey={ov} />
    </View>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 160, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, borderRadius: t.radius, padding: 16, gap: 4 }}>
      <Txt sub size={13}>{label}</Txt>
      <Txt bold size={24}>{value}</Txt>
    </View>
  );
}

type Run = (fn: () => Promise<unknown>, sitesChanged?: boolean) => Promise<boolean>;

function AccountSection({ api, ov, account, run }: { api: AdminApi; ov: PlatformOverview; account: PlatformAccountRow; run: Run }) {
  const t = useTheme();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name);
  const [notes, setNotes] = useState(account.notes ?? '');
  const sites = ov.sites.filter((s) => s.accountId === account.id);
  const empty = !account.siteIds.length && !account.ownerIds.length;
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <H size={19} level={3}>{account.name}</H>
        {account.builtIn ? <Badge label="WhatBox" /> : null}
        {account.free ? <Badge label="Free" tone="online" /> : null}
        <View style={{ marginLeft: 'auto' }}><Txt bold>{account.free ? 'Not billed' : `${money(account.estimateCents)} this month`}</Txt></View>
      </View>
      <Txt sub size={14}>{`${sites.length} ${sites.length === 1 ? 'site' : 'sites'} · ${account.members.toLocaleString()} members · ${account.ownerIds.length} owner ${account.ownerIds.length === 1 ? 'login' : 'logins'}`}</Txt>
      {account.notes ? <Txt sub size={13}>{account.notes}</Txt> : null}
      {!account.builtIn ? (
        editing ? (
          <View style={{ gap: 10, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
            <Field label="Account name" value={name} onChangeText={setName} />
            <Field label="Notes (only WhatBox sees these)" value={notes} onChangeText={setNotes} multiline />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn size="sm" label="Save" onPress={() => run(() => api.saveAccount({ id: account.id, name, notes })).then((ok) => ok && setEditing(false))} />
              <Btn size="sm" kind="ghost" label="Cancel" onPress={() => setEditing(false)} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" kind="secondary" label="Edit account" onPress={() => setEditing(true)} accessibilityLabel={`Edit ${account.name}`} />
            {empty ? <Btn size="sm" kind="ghost" label="Remove account" onPress={() => run(() => api.deleteAccount(account.id))} accessibilityLabel={`Remove ${account.name}`} /> : null}
          </View>
        )
      ) : null}

      <Txt bold size={15}>Sites</Txt>
      {sites.length ? sites.map((s) => <SiteRow key={s.id} api={api} s={s} ov={ov} run={run} />) : <Txt sub size={14}>No sites yet.</Txt>}
      <NewSite api={api} ov={ov} account={account} run={run} />

      <Txt bold size={15}>Owner logins</Txt>
      <Owners api={api} ov={ov} account={account} run={run} />
    </Card>
  );
}

function NewAccount({ api, run }: { api: AdminApi; run: Run }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  if (!open) return <Btn label="Add an owner account" icon="plus" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: 10 }}>
      <H size={17} level={3}>New owner account</H>
      <Txt sub size={14}>A business that will own one or more sites. Its sites are billed at the base fee plus usage.</Txt>
      <Field label="Business name" value={name} onChangeText={setName} placeholder="Acme Dating LLC" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn size="sm" label="Create account" onPress={() => run(() => api.saveAccount({ name })).then((ok) => { if (ok) { setOpen(false); setName(''); } })} />
        <Btn size="sm" kind="ghost" label="Cancel" onPress={() => setOpen(false)} />
      </View>
    </Card>
  );
}

const parseCodes = (v: string) => v.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean);

function SiteRow({ api, s, ov, run }: { api: AdminApi; s: PlatformSiteRow; ov: PlatformOverview; run: Run }) {
  const owners = ov.owners;
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(s.name);
  const [domains, setDomains] = useState(s.domains.join(', '));
  const [accountId, setAccountId] = useState(s.accountId ?? '');
  const target = ov.accounts.find((a) => a.id === accountId);
  const owned = target ? target.free : s.licensing.owned;
  const [base, setBase] = useState(String(s.licensing.baseMonthlyCents / 100));
  const [rates, setRates] = useState<Record<string, string>>(Object.fromEntries(USAGE.map((u) => [u.kind, String(s.licensing.ratesCents[u.kind] ?? 0)])));
  const [aiCheck, setAiCheck] = useState(s.aiPhotoCheck);
  const [highRisk, setHighRisk] = useState(s.highRiskCountries.join(', '));
  const [highRiskDefault, setHighRiskDefault] = useState(s.highRiskDefault);
  const ownerNames = s.ownerIds.map((id) => owners.find((o) => o.id === id)?.name ?? id).join(', ');
  const suspended = s.status === 'suspended';
  return (
    <Card style={{ gap: 10, borderColor: suspended ? t.alert : t.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Txt bold size={17}>{s.name}</Txt>
        <Badge label={s.mode} />
        {suspended ? <Badge label="Suspended" tone="alert" /> : null}
        {s.aiPhotoCheck ? <Badge label="Photo AI on" tone="online" /> : null}
        {s.highRiskCountries.length ? null : <Badge label="Country suspend off" tone="dark" />}
        <View style={{ marginLeft: 'auto' }}><Txt bold>{s.licensing.owned ? 'Free' : money(s.estimateCents)}</Txt></View>
      </View>
      <Txt sub size={14}>{s.domains.join(' · ') || 'No domain yet'} · {s.members.toLocaleString()} members · Owner: {ownerNames || 'none'}</Txt>
      <Txt sub size={13}>{USAGE.map((u) => `${u.label}: ${(s.usage[u.kind] ?? 0).toLocaleString()}`).join(' · ')}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" kind="secondary" label={open ? 'Close' : 'Edit'} onPress={() => setOpen(!open)} />
        <Btn size="sm" kind={suspended ? 'primary' : 'danger'} label={suspended ? 'Resume site' : 'Suspend site'}
          onPress={() => run(() => api.platformUpdateSite(s.id, { status: suspended ? 'active' : 'suspended' }), true)} accessibilityLabel={`${suspended ? 'Resume' : 'Suspend'} ${s.name}`} />
      </View>
      {open ? (
        <View style={{ gap: 10, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
          <Field label="Name" value={name} onChangeText={setName} />
          <Field label="Domains" value={domains} onChangeText={setDomains} hint="Comma-separated. Point each domain's DNS at WhatBox first." />
          <ChipPicker label="Owner account" options={ov.accounts.map((a) => a.name)} value={target?.name} onChange={(v: string) => setAccountId(ov.accounts.find((a) => a.name === v)?.id ?? '')} />
          {accountId && accountId !== s.accountId ? <Notice tone="warn">{`Moving ${s.name} to ${target?.name}: owner logins of its current account lose access right away.${target?.free ? ' It will no longer be billed.' : ''}`}</Notice> : null}
          <Toggle label="Check new photos with WhatBox AI" hint={owned ? 'Finds explicit photos and phone numbers, emails, handles or QR codes in photos. Free on WhatBox sites.' : 'Finds explicit photos and contact info in photos. Billed per photo at the rate below.'} value={aiCheck} onChange={setAiCheck} />
          <Toggle label="Use WhatBox's default high-risk country list" hint={`Sign-ins from these countries are suspended at once: ${DEFAULT_HIGH_RISK_COUNTRIES.map(countryName).join(', ')}.`}
            value={highRiskDefault} onChange={(v: boolean) => { setHighRiskDefault(v); if (v) setHighRisk(DEFAULT_HIGH_RISK_COUNTRIES.join(', ')); }} />
          {!highRiskDefault ? (
            <Field label="Suspend sign-ins from these countries" value={highRisk} onChangeText={setHighRisk}
              hint={`Two-letter codes, comma-separated (NG, GH, TG). Leave empty to turn this off for ${s.name}. ${parseCodes(highRisk).map(countryName).join(', ')}`} />
          ) : null}
          {!owned ? (
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <View style={{ width: 150 }}><Field label="Base fee ($/mo)" keyboardType="decimal-pad" value={base} onChangeText={setBase} /></View>
              {USAGE.map((u) => (
                <View key={u.kind} style={{ width: 150 }}>
                  <Field label={`¢ per ${u.unit}`} keyboardType="decimal-pad" value={rates[u.kind]} onChangeText={(v) => setRates({ ...rates, [u.kind]: v })} />
                </View>
              ))}
            </View>
          ) : null}
          <Btn size="sm" label="Save" style={{ alignSelf: 'flex-start' }} onPress={() => run(() => api.platformUpdateSite(s.id, {
            name, domains: domains.split(',').map((d) => d.trim()).filter(Boolean), aiPhotoCheck: aiCheck,
            highRiskCountries: highRiskDefault ? null : parseCodes(highRisk),
            ...(accountId && accountId !== s.accountId ? { accountId } : {}),
            licensing: { owned, baseMonthlyCents: Math.round(Number(base) * 100) || 0, ratesCents: Object.fromEntries(USAGE.map((u) => [u.kind, Number(rates[u.kind]) || 0])) },
          }), true).then((ok) => ok && setOpen(false))} />
        </View>
      ) : null}
    </Card>
  );
}

function NewSite({ api, ov, account, run }: { api: AdminApi; ov: PlatformOverview; account: PlatformAccountRow; run: Run }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ slug: '', name: '', domains: '', mode: 'standard' as SiteMode, template: ov.sites[0]?.id ?? '', owners: [] as string[] });
  if (!open) return <Btn size="sm" label="Add a site" icon="plus" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setOpen(true)} accessibilityLabel={`Add a site to ${account.name}`} />;
  const ownerList = ov.owners.filter((o) => o.role === 'owner' && o.accountId === account.id);
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>{`Add a site to ${account.name}`}</H>
      <Txt sub size={14}>{`The new site gets its own database and encryption key. Its paywall starts off and it takes no payments until the owner picks a processor.${account.free ? '' : ' It is billed to this account.'}`}</Txt>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="SwingAndScore" /></View>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Short name" value={f.slug} onChangeText={(v) => setF({ ...f, slug: v.toLowerCase().replace(/[^a-z0-9]/g, '') })} placeholder="swingandscore" hint="Lowercase letters and digits. Can't change later." /></View>
      </View>
      <Field label="Domains" value={f.domains} onChangeText={(v) => setF({ ...f, domains: v })} placeholder="swingandscore.com" hint="Comma-separated" />
      <ChipPicker label="Mode" options={['standard', 'sensitive', 'adult']} value={f.mode} onChange={(v: SiteMode) => setF({ ...f, mode: v })} />
      <ChipPicker label="Copy profile fields and look from" options={ov.sites.map((s) => s.name)} value={ov.sites.find((s) => s.id === f.template)?.name} onChange={(v: string) => setF({ ...f, template: ov.sites.find((s) => s.name === v)?.id ?? '' })} />
      {ownerList.length ? (
        <View style={{ gap: 4 }}>
          <Txt bold size={14}>Owners</Txt>
          {ownerList.map((o) => <Check key={o.id} label={`${o.name} (${o.email})`} value={f.owners.includes(o.id)} onChange={(v) => setF({ ...f, owners: v ? [...f.owners, o.id] : f.owners.filter((x) => x !== o.id) })} />)}
        </View>
      ) : null}
      {f.mode === 'adult' ? <Notice tone="warn">Adult sites need CCBill or another adult-friendly processor. PayPal and Stripe are blocked for them.</Notice> : null}
      <View style={{ flexDirection: 'row', gap: 8, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
        <Btn label="Create site" onPress={() => run(() => api.createSite({ slug: f.slug, name: f.name, domains: f.domains.split(',').map((d) => d.trim()).filter(Boolean), mode: f.mode, ownerIds: f.owners, templateSiteId: f.template, accountId: account.id }), true).then((ok) => ok && setOpen(false))} />
        <Btn label="Cancel" kind="ghost" onPress={() => setOpen(false)} />
      </View>
    </Card>
  );
}

function Owners({ api, ov, account, run }: { api: AdminApi; ov: PlatformOverview; account: PlatformAccountRow; run: Run }) {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const owners = ov.owners.filter((o) => o.role === 'owner' && o.accountId === account.id);
  return (
    <View style={{ gap: 12 }}>
      {!owners.length && editing !== 'new' ? <Txt sub size={14}>{account.builtIn ? 'None. You manage these sites as WhatBox staff.' : 'No owner logins yet.'}</Txt> : null}
      {owners.map((o) => editing === o.id ? <OwnerForm key={o.id} api={api} ov={ov} account={account} owner={o} run={run} done={() => setEditing(null)} /> : (
        <Card key={o.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Txt bold>{o.name}</Txt><Txt sub size={14}>{o.email}</Txt>
            <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: 8 }}>
              <Btn size="sm" kind="secondary" label="Edit" onPress={() => setEditing(o.id)} accessibilityLabel={`Edit ${o.name}`} />
              <Btn size="sm" kind="ghost" label="Remove" onPress={() => run(() => api.deleteOwner(o.id), true)} accessibilityLabel={`Remove ${o.name}`} />
            </View>
          </View>
          <Txt sub size={14}>{o.siteIds.map((id) => ov.sites.find((s) => s.id === id)?.name ?? id).join(', ') || 'No sites yet'}</Txt>
        </Card>
      ))}
      {editing === 'new' ? <OwnerForm api={api} ov={ov} account={account} run={run} done={() => setEditing(null)} /> : <Btn size="sm" label="Add an owner login" icon="plus" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setEditing('new')} accessibilityLabel={`Add an owner login to ${account.name}`} />}
    </View>
  );
}

function OwnerForm({ api, ov, account, owner, run, done }: { api: AdminApi; ov: PlatformOverview; account: PlatformAccountRow; owner?: AdminUser; run: Run; done: () => void }) {
  const [email, setEmail] = useState(owner?.email ?? '');
  const [name, setName] = useState(owner?.name ?? '');
  const [sites, setSites] = useState<string[]>(owner?.siteIds ?? []);
  return (
    <Card style={{ gap: 10 }}>
      <H size={17} level={3}>{owner ? `Edit ${owner.name}` : `New owner login for ${account.name}`}</H>
      <Txt sub size={14}>{`They can only see and manage the ${account.name} sites you tick here. They never see any other site.`}</Txt>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /></View>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Name" value={name} onChangeText={setName} /></View>
      </View>
      <Txt bold size={14}>Sites they manage</Txt>
      {ov.sites.filter((s) => s.accountId === account.id).map((s) => <Check key={s.id} label={s.name} value={sites.includes(s.id)} onChange={(v) => setSites(v ? [...sites, s.id] : sites.filter((x) => x !== s.id))} />)}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn size="sm" label="Save owner" onPress={() => run(() => api.saveOwner({ id: owner?.id, email, name, siteIds: sites, accountId: account.id }), true).then((ok) => ok && done())} />
        <Btn size="sm" kind="ghost" label="Cancel" onPress={done} />
      </View>
    </Card>
  );
}

// The shared photo check service: the dating sites, WhatBox's other apps, and any outside site or app
// that pays to use it. Keys are shown once, when made; WhatBox AI only keeps a fingerprint of them.
export function WhatBoxAiPanel({ api, siteNames }: { api: AdminApi; siteNames: Record<string, string> }) {
  const now = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(now);
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Btn size="sm" kind="secondary" label="‹ Earlier" onPress={() => setMonth(shiftMonth(month, -1))} />
        <Txt bold size={16}>{monthName(month)}</Txt>
        {month < now ? <Btn size="sm" kind="secondary" label="Later ›" onPress={() => setMonth(shiftMonth(month, 1))} /> : null}
      </View>
      <AiSection api={api} month={month} siteNames={siteNames} />
    </View>
  );
}

function AiSection({ api, month, siteNames }: { api: AdminApi; month: string; siteNames: Record<string, string> }) {
  const t = useTheme();
  const [ai, setAi] = useState<AiOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', owned: true, rate: '0.5' });
  const load = useCallback(async () => { try { setAi(await api.ai(month)); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load WhatBox AI.'); } }, [api, month]);
  useEffect(() => { load(); }, [load]);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); await load(); return true; } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong.'); return false; }
  };
  if (!ai) return error ? <ErrorText error={error} /> : <Loading />;
  if (!ai.available) return <Notice tone="warn" title="WhatBox AI is not reachable">{ai.message ?? 'Not connected.'}</Notice>;

  return (
    <View style={{ gap: 12 }}>
      <Txt sub size={14}>One photo check service for every WhatBox site and app. It rates photos (safe, suggestive, explicit) and finds phone numbers, emails, social handles and QR codes in them. Photos are checked and never kept. Each app or site below has its own key.</Txt>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <Tile label="Photos checked" value={ai.totalChecks.toLocaleString()} />
        <Tile label="Billed to outside apps" value={money(ai.totalCents)} />
      </View>
      {ai.url ? <Txt sub size={13}>{`Address for apps: ${ai.url}`}</Txt> : null}
      <ErrorText error={error} />
      {newKey ? (
        <Notice tone="success" title={`Key for ${newKey.name}`}>
          {`Copy this key now and give it to whoever runs ${newKey.name}. It will not be shown again.\n\n${newKey.key}`}
        </Notice>
      ) : null}
      {ai.callers.map((c) => <AiCallerCard key={c.id} c={c} siteNames={siteNames} act={act} api={api} onKey={(key) => setNewKey({ name: c.name, key })} />)}
      {adding ? (
        <Card style={{ gap: 10 }}>
          <H size={17} level={3}>Add an app or site</H>
          <Field label="Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="WhatBox chat app" />
          <Toggle label="Owned by WhatBox" hint="WhatBox's own apps are never billed." value={f.owned} onChange={(v) => setF({ ...f, owned: v })} />
          {!f.owned ? <View style={{ width: 180 }}><Field label="¢ per photo" keyboardType="decimal-pad" value={f.rate} onChangeText={(v) => setF({ ...f, rate: v })} /></View> : null}
          <View style={{ flexDirection: 'row', gap: 8, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
            <Btn size="sm" label="Create key" onPress={() => act(async () => {
              const r = await api.aiAddCaller({ name: f.name, billable: !f.owned, rateCents: f.owned ? 0 : Number(f.rate) || 0 });
              setNewKey({ name: r.caller.name, key: r.key });
            }).then((ok) => { if (ok) { setAdding(false); setF({ name: '', owned: true, rate: '0.5' }); } })} />
            <Btn size="sm" kind="ghost" label="Cancel" onPress={() => setAdding(false)} />
          </View>
        </Card>
      ) : <Btn label="Add an app or site" icon="plus" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => { setNewKey(null); setAdding(true); }} />}
    </View>
  );
}

function AiCallerCard({ c, siteNames, act, api, onKey }: { c: AiCallerRow; siteNames: Record<string, string>; act: (fn: () => Promise<unknown>) => Promise<boolean>; api: AdminApi; onKey: (key: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState(String(c.rateCents));
  const [billable, setBillable] = useState(c.billable);
  const [confirmKey, setConfirmKey] = useState(false);
  const platformCaller = c.id === 'whatbox-dating';
  return (
    <Card style={{ gap: 8, borderColor: c.enabled ? t.line : t.alert }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Txt bold size={16}>{c.name}</Txt>
        {!c.billable ? <Badge label="WhatBox" /> : null}
        {!c.enabled ? <Badge label="Turned off" tone="alert" /> : null}
        <View style={{ marginLeft: 'auto' }}><Txt bold>{c.billable ? money(c.estimateCents) : 'Free'}</Txt></View>
      </View>
      <Txt sub size={14}>{`${c.checks.toLocaleString()} photos checked · ${c.flaggedAdult.toLocaleString()} suggestive or explicit · ${c.flaggedContact.toLocaleString()} with contact info · key ends …${c.keyHint}`}</Txt>
      {c.accounts.length ? <Txt sub size={13}>{c.accounts.map((a) => `${siteNames[a.account] ?? a.account}: ${a.checks.toLocaleString()}`).join(' · ')}</Txt> : null}
      {platformCaller ? <Txt sub size={13}>Outside dating sites are billed per photo on their own site bill above (Photo AI checks).</Txt> : null}
      {!platformCaller ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn size="sm" kind="secondary" label={open ? 'Close' : 'Edit'} onPress={() => setOpen(!open)} accessibilityLabel={`Edit ${c.name}`} />
          <Btn size="sm" kind={c.enabled ? 'danger' : 'primary'} label={c.enabled ? 'Turn off' : 'Turn on'} onPress={() => act(() => api.aiUpdateCaller(c.id, { enabled: !c.enabled }))} accessibilityLabel={`${c.enabled ? 'Turn off' : 'Turn on'} ${c.name}`} />
          {confirmKey
            ? <Btn size="sm" kind="danger" label="Replace key: the old one stops working" onPress={() => act(async () => onKey((await api.aiReplaceKey(c.id)).key)).then(() => setConfirmKey(false))} accessibilityLabel={`Confirm new key for ${c.name}`} />
            : <Btn size="sm" kind="ghost" label="New key" onPress={() => setConfirmKey(true)} accessibilityLabel={`New key for ${c.name}`} />}
        </View>
      ) : null}
      {open ? (
        <View style={{ gap: 10, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
          <Toggle label="Bill for photo checks" hint="Off for WhatBox's own apps." value={billable} onChange={setBillable} />
          {billable ? <View style={{ width: 180 }}><Field label="¢ per photo" keyboardType="decimal-pad" value={rate} onChangeText={setRate} /></View> : null}
          <Btn size="sm" label="Save" style={{ alignSelf: 'flex-start' }} onPress={() => act(() => api.aiUpdateCaller(c.id, { billable, rateCents: Number(rate) || 0 })).then((ok) => ok && setOpen(false))} />
        </View>
      ) : null}
    </Card>
  );
}
