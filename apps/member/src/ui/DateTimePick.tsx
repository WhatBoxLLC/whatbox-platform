// Date and time pickers for event forms. Values stay "YYYY-MM-DD" and "HH:MM" (24-hour), the same as the
// text fields they replace. What people see is always US style ("Sat, Dec 12, 2026", "7:00 PM"), whatever
// the browser's language, so one picker works the same on the web, phones and the admin.
import { STATES_PROVINCES } from '@whatbox/core';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Chip, Field, Icon, Txt, useTheme } from './kit';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseDay = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? { y: +v.slice(0, 4), m: +v.slice(5, 7) - 1, d: +v.slice(8, 10) } : null);

/** "Sat, Dec 12, 2026" */
export function usDayLabel(v: string): string {
  const p = parseDay(v);
  if (!p) return '';
  return new Date(Date.UTC(p.y, p.m, p.d, 12)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
/** "7:00 PM" */
export function usTimeLabel(v: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v);
  if (!m) return '';
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}

function Box({ label, text, placeholder, icon, open, onPress, onClear }: { label: string; text: string; placeholder: string; icon: 'calendar' | 'clock' | 'pin' | 'globe'; open: boolean; onPress: () => void; onClear?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt bold size={14}>{label}</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text || placeholder}`} accessibilityState={{ expanded: open }} onPress={onPress}
        style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1.5, borderColor: open ? t.accent : '#CFC7BB', backgroundColor: t.surface, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={icon} size={18} color={t.sub} />
        <Txt size={16} color={text ? t.ink : '#8C948F'} style={{ flex: 1 }}>{text || placeholder}</Txt>
        {onClear && text ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={onClear} hitSlop={10}><Icon name="x" size={16} color={t.sub} /></Pressable>
        ) : null}
      </Pressable>
    </View>
  );
}

/** A month calendar. min (YYYY-MM-DD) greys out earlier days. */
export function DatePick({ label, value, onChange, min, placeholder = 'Pick a date', optional }: { label: string; value: string; onChange: (v: string) => void; min?: string; placeholder?: string; optional?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const today = new Date();
  const start = parseDay(value) ?? parseDay(min ?? '') ?? { y: today.getFullYear(), m: today.getMonth(), d: today.getDate() };
  const [view, setView] = useState({ y: start.y, m: start.m });
  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const step = (n: number) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const todayStr = ymd(today.getFullYear(), today.getMonth(), today.getDate());
  return (
    <View style={{ gap: 6 }}>
      <Box label={label} text={usDayLabel(value)} placeholder={placeholder} icon="calendar" open={open} onPress={() => setOpen(!open)} onClear={optional ? () => onChange('') : undefined} />
      {open ? (
        <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 10, gap: 6, backgroundColor: t.surface, maxWidth: 360 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => step(-1)} style={{ padding: 8 }}><Icon name="back" size={18} color={t.accent} /></Pressable>
            <Txt bold style={{ flex: 1, textAlign: 'center' }}>{`${MONTHS[view.m]} ${view.y}`}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => step(1)} style={{ padding: 8 }}><Icon name="next" size={18} color={t.accent} /></Pressable>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Txt key={i} sub size={12} bold style={{ flex: 1, textAlign: 'center' }}>{d}</Txt>)}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={{ flexDirection: 'row' }}>
              {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
                if (!d) return <View key={i} style={{ flex: 1, height: 40 }} />;
                const v = ymd(view.y, view.m, d);
                const on = v === value, off = !!min && v < min;
                return (
                  <Pressable key={i} disabled={off} accessibilityRole="button" accessibilityLabel={usDayLabel(v)} accessibilityState={{ selected: on, disabled: off }}
                    onPress={() => { onChange(v); setOpen(false); }}
                    style={{ flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.accent : 'transparent', borderWidth: v === todayStr && !on ? 1 : 0, borderColor: t.accent }}>
                      <Txt size={15} bold={on} color={on ? '#FFFFFF' : off ? '#C4BDB2' : t.ink}>{String(d)}</Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Hour, minute (every 5) and AM/PM. */
export function TimePick({ label, value, onChange, placeholder = 'Pick a time', optional }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; optional?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const m = /^(\d{1,2}):(\d{2})$/.exec(value);
  const h24 = m ? +m[1] : 19, min = m ? +m[2] : 0;
  const pm = h24 >= 12, h12 = h24 % 12 || 12;
  const set = (h: number, mm: number, p: boolean) => onChange(`${pad((h % 12) + (p ? 12 : 0))}:${pad(mm)}`);
  return (
    <View style={{ gap: 6 }}>
      <Box label={label} text={usTimeLabel(value)} placeholder={placeholder} icon="clock" open={open} onPress={() => { if (!m && !open) set(h12, min, pm); setOpen(!open); }} onClear={optional ? () => { onChange(''); setOpen(false); } : undefined} />
      {open ? (
        <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 12, gap: 10, backgroundColor: t.surface, maxWidth: 420 }}>
          <Txt sub size={13} bold>Hour</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => <Chip key={h} label={String(h)} selected={h === h12} onPress={() => set(h, min, pm)} />)}
          </View>
          <Txt sub size={13} bold>Minutes</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((x) => <Chip key={x} label={`:${pad(x)}`} selected={x === min} onPress={() => set(h12, x, pm)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Chip label="AM" selected={!pm} onPress={() => set(h12, min, false)} />
            <Chip label="PM" selected={pm} onPress={() => set(h12, min, true)} />
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={{ paddingHorizontal: 12, paddingVertical: 8 }}><Txt bold color={t.accent}>Done</Txt></Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** State or province: a list of US states and Canadian provinces, filtered as you type. onChange also
 *  gives the country ('US' or 'CA'). Stored as the two-letter code, like "TX" or "ON". */
export function RegionPick({ label = 'State or province', value, country, onChange, optional }: { label?: string; value: string; country?: string; onChange: (code: string, country: 'US' | 'CA' | '') => void; optional?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const cur = STATES_PROVINCES.find((r) => r.code === value.toUpperCase() && (!country || r.country === country.toUpperCase()))
    ?? STATES_PROVINCES.find((r) => r.name.toLowerCase() === value.toLowerCase());
  const text = cur ? `${cur.name} (${cur.code})` : value;
  const needle = q.trim().toLowerCase();
  const list = STATES_PROVINCES.filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.code.toLowerCase() === needle);
  return (
    <View style={{ gap: 6 }}>
      <Box label={label} text={text} placeholder="Choose" icon="pin" open={open} onPress={() => { setOpen(!open); setQ(''); }} onClear={optional ? () => onChange('', '') : undefined} />
      {open ? (
        <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 10, gap: 6, backgroundColor: t.surface, maxWidth: 420 }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Type to filter" autoFocus accessibilityLabel={`Filter ${label}`} placeholderTextColor="#8C948F"
            style={{ fontSize: 16, color: t.ink, borderWidth: 1, borderColor: '#CFC7BB', borderRadius: 8, paddingHorizontal: 10, minHeight: 40 }} />
          <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {(['US', 'CA'] as const).map((c) => {
              const rows = list.filter((r) => r.country === c);
              if (!rows.length) return null;
              return (
                <View key={c}>
                  <Txt sub size={12} bold style={{ paddingVertical: 6 }}>{c === 'US' ? 'United States' : 'Canada'}</Txt>
                  {rows.map((r) => {
                    const on = cur?.code === r.code && cur.country === r.country;
                    return (
                      <Pressable key={c + r.code} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { onChange(r.code, r.country); setOpen(false); }}
                        style={{ paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, backgroundColor: on ? t.accentSoft : 'transparent' }}>
                        <Txt bold={on}>{`${r.name} (${r.code})`}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
            {!list.length ? <Txt sub>No match.</Txt> : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

export const DURATIONS = [1, 1.5, 2, 3, 4, 6, 8];
const hoursLabel = (h: number) => (h === 1 ? '1 hour' : `${h} hours`);

/** How long the event runs. value in hours; 0 = "Other" (the form then shows an end date and time). */
export function DurationPick({ value, onChange, allowOther }: { value: number; onChange: (h: number) => void; allowOther?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt bold size={14}>How long</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {DURATIONS.map((h) => <Chip key={h} label={hoursLabel(h)} selected={value === h} onPress={() => onChange(h)} />)}
        {allowOther ? <Chip label="Other end time" selected={value === 0} onPress={() => onChange(0)} /> : null}
      </View>
    </View>
  );
}

// Every country by its two-letter code, named in English. Built from the browser's own country names, with
// United States and Canada first. Where the names aren't available (older phones) it offers those two.
let countryList: { code: string; name: string }[] | null = null;
function countries() {
  if (countryList) return countryList;
  const out: { code: string; name: string }[] = [];
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    const A = 65;
    for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      if (['EU', 'EZ', 'UN', 'ZZ', 'XA', 'XB', 'QO', 'AA', 'XK'].includes(code)) continue;
      const name = dn.of(code);
      if (name && name !== code && !/unknown|outlying|pseudo/i.test(name)) out.push({ code, name });
    }
  } catch { /* fall through */ }
  const first = [{ code: 'US', name: 'United States' }, { code: 'CA', name: 'Canada' }];
  countryList = [...first, ...out.filter((c) => c.code !== 'US' && c.code !== 'CA').sort((a, b) => a.name.localeCompare(b.name))];
  return countryList;
}
export const countryLabel = (code: string) => countries().find((c) => c.code === code.toUpperCase())?.name ?? code;

/** Country: a filterable list, stored as the two-letter code ("US"). */
export function CountryPick({ label = 'Country', value, onChange }: { label?: string; value: string; onChange: (code: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = countries().filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.code.toLowerCase() === needle);
  return (
    <View style={{ gap: 6 }}>
      <Box label={label} text={value ? countryLabel(value) : ''} placeholder="Choose" icon="globe" open={open} onPress={() => { setOpen(!open); setQ(''); }} />
      {open ? (
        <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 10, gap: 6, backgroundColor: t.surface, maxWidth: 420 }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Type to filter" autoFocus accessibilityLabel={`Filter ${label}`} placeholderTextColor="#8C948F"
            style={{ fontSize: 16, color: t.ink, borderWidth: 1, borderColor: '#CFC7BB', borderRadius: 8, paddingHorizontal: 10, minHeight: 40 }} />
          <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {list.map((c) => (
              <Pressable key={c.code} accessibilityRole="button" accessibilityState={{ selected: c.code === value }} onPress={() => { onChange(c.code); setOpen(false); }}
                style={{ paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, backgroundColor: c.code === value ? t.accentSoft : 'transparent' }}>
                <Txt bold={c.code === value}>{c.name}</Txt>
              </Pressable>
            ))}
            {!list.length ? <Txt sub>No match.</Txt> : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Country, then state or province (a list for the US and Canada, typed for anywhere else). */
export function PlacePick({ country, region, onChange }: { country: string; region: string; onChange: (p: { country: string; region: string }) => void }) {
  const listed = !country || country === 'US' || country === 'CA';
  return (
    <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
      <View style={{ flex: 1, minWidth: 200 }}>
        <CountryPick value={country} onChange={(c) => onChange({ country: c, region: c === country ? region : '' })} />
      </View>
      <View style={{ flex: 1, minWidth: 200 }}>
        {listed
          ? <RegionPick label={country === 'CA' ? 'Province' : country === 'US' ? 'State' : 'State or province'} value={region} country={country}
              onChange={(r, c) => onChange({ country: c || country, region: r })} />
          : <Field label="State or region (optional)" value={region} onChangeText={(v) => onChange({ country, region: v })} />}
      </View>
    </View>
  );
}
