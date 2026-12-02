// "Missed by WhatBox AI": an admin reports something the checks let through, says what is wrong, and can
// tell WhatBox to look for the same words from now on. The form opens from a member's profile (username,
// About me, a photo or a message); the Teach WhatBox AI tab lists everything taught on the site.
import {
  ApiError, type AdminApi, type AdminLessons, type AiLessonView, issueLabel, LESSON_ISSUES, LESSON_WHERE, type LessonIssue, type LessonPattern,
  type LessonScan, type LessonWhere, type PhotoView, suggestPattern,
} from '@whatbox/core';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Badge, Btn, Card, Chip, ErrorText, Field, Loading, Notice, PhotoTile, relTime, Segmented, Toggle, Txt, useTheme } from './kit';

export interface TeachTarget {
  where: LessonWhere;
  memberId: string;
  memberName: string;
  /** Username: the display name. About me: the whole text. Message: its body. */
  text?: string;
  photo?: PhotoView;
  messageId?: string;
}

const WHERE_HINT: Record<LessonWhere, string> = {
  name: 'The username itself is the problem.',
  about: 'Something in About me. Paste just the part that was missed, or leave it empty for the whole text.',
  photo: 'Something in the photo. Type any words you can read in it (a phone number, "text me", "DTF").',
  message: 'Something in this message.',
};
const MODES: { value: LessonPattern['mode']; label: string }[] = [
  { value: 'words', label: 'These words' },
  { value: 'shape', label: 'Same letters, any numbers' },
];

const scanLine = (s: LessonScan) => s.count === 0
  ? `No other active member has these words in their username or About me right now.`
  : `${s.count} active member${s.count === 1 ? ' has' : 's have'} these words in their username or About me right now.`;

/** The report form: what was missed, what is wrong, a short explanation and (optionally) words to look for. */
export function TeachAiForm({ api, siteId, target, onDone, onCancel, onSaved }: {
  api: AdminApi; siteId: string; target: TeachTarget; onDone: (msg: string) => void; onCancel: () => void; onSaved?: () => void;
}) {
  const t = useTheme();
  const [where, setWhere] = useState<LessonWhere>(target.where);
  const [issues, setIssues] = useState<LessonIssue[]>([]);
  const [note, setNote] = useState('');
  const [example, setExample] = useState('');
  const suggested = suggestPattern('name', target.memberName);
  const [lookFor, setLookFor] = useState(target.where === 'name' && !!suggested);
  const [pattern, setPattern] = useState<LessonPattern>(target.where === 'name' && suggested ? suggested : { text: '', mode: 'words' });
  const [preview, setPreview] = useState<{ busy?: boolean; scan?: LessonScan; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ lessonId: string; scan: LessonScan } | null>(null);
  const [flagging, setFlagging] = useState(false);

  // Only the kinds this report can be about: a photo or message report stays on that photo or message.
  const wheres = LESSON_WHERE.filter((w) => (target.photo ? w.value === 'photo' : target.messageId ? w.value === 'message' : w.value === 'name' || w.value === 'about'));
  const pickWhere = (w: LessonWhere) => {
    setWhere(w);
    if (w === 'name' && suggested && !pattern.text) { setPattern(suggested); setLookFor(true); }
  };
  const toggleIssue = (i: LessonIssue) => setIssues(issues.includes(i) ? issues.filter((x) => x !== i) : [...issues, i]);
  const check = async () => {
    setPreview({ busy: true });
    try { setPreview({ scan: await api.scanLesson(siteId, { pattern }) }); } catch (e) { setPreview({ error: e instanceof ApiError ? e.message : 'Could not check.' }); }
  };
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const r = await api.teach(siteId, {
        where, issues, note, memberId: target.memberId, photoId: target.photo?.id, messageId: target.messageId,
        example: where === 'about' || where === 'photo' ? example : undefined, pattern: lookFor && pattern.text.trim() ? pattern : undefined,
      });
      if (r.lesson.pattern) { setSaved({ lessonId: r.lesson.id, scan: r.found }); onSaved?.(); }
      else onDone('Saved. WhatBox AI will use it as an example. Add words to look for on the Teach WhatBox AI tab any time.');
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
    setBusy(false);
  };

  if (saved) {
    const others = saved.scan.sample.filter((s) => s.memberId !== target.memberId);
    return (
      <View style={{ gap: 10, backgroundColor: t.ground, borderRadius: 12, padding: 14 }}>
        <Txt bold>Saved. WhatBox now looks for "{pattern.text}"</Txt>
        <Txt size={15}>New usernames, About me edits and first messages with these words go to the moderation queue. {target.memberName} is there now for you to decide.</Txt>
        <Txt size={15}>{scanLine(saved.scan)}</Txt>
        {others.length ? <Txt sub size={14}>{others.slice(0, 6).map((s) => `${s.name} (${s.where}: "${s.found}")`).join(' · ')}{saved.scan.count > 7 ? ' …' : ''}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {others.length ? (
            <Btn size="sm" label={`Put ${saved.scan.count === 1 ? 'them' : 'all of them'} up for review`} busy={flagging} onPress={async () => {
              setFlagging(true);
              try {
                const r = await api.scanLesson(siteId, { id: saved.lessonId, apply: true });
                onDone(`Saved. ${r.flagged ?? 0} more member${r.flagged === 1 ? ' is' : 's are'} waiting in the moderation queue.`);
              } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not flag them.'); setFlagging(false); }
            }} />
          ) : null}
          <Btn size="sm" kind="secondary" label="Done" onPress={() => onDone(`Saved. WhatBox now looks for "${pattern.text}".`)} />
        </View>
        <ErrorText error={error} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12, backgroundColor: t.ground, borderRadius: 12, padding: 14 }}>
      <Txt bold>Missed by WhatBox AI</Txt>
      <Txt sub size={14}>Tell WhatBox what it missed on {target.memberName}'s profile. It's saved for this site only, and you can review or undo it on the Teach WhatBox AI tab. This doesn't suspend anyone.</Txt>
      {wheres.length > 1 ? <Segmented<LessonWhere> value={where} onChange={pickWhere} options={wheres} /> : null}
      {target.photo ? <PhotoTile photo={target.photo} style={{ width: 120, height: 120 }} /> : null}
      {where === 'name' ? <Txt size={15}>Username: <Txt bold size={15}>{target.memberName}</Txt></Txt> : null}
      {where === 'message' && target.text ? <View style={{ backgroundColor: t.surface, borderRadius: 10, padding: 10 }}><Txt size={15}>"{target.text}"</Txt></View> : null}
      <Txt sub size={13}>{WHERE_HINT[where]}</Txt>
      {where === 'about' || where === 'photo' ? (
        <Field label={where === 'photo' ? 'Words in the photo (optional)' : 'The part that was missed (optional)'} value={example} onChangeText={setExample}
          multiline style={{ minHeight: 60 }} placeholder={where === 'photo' ? 'text me if your DTF 555-123-4567' : undefined} />
      ) : null}
      <View style={{ gap: 8 }}>
        <Txt bold size={14}>What's wrong (pick any)</Txt>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {LESSON_ISSUES.map((i) => <Chip key={i.value} label={i.label} selected={issues.includes(i.value)} onPress={() => toggleIssue(i.value)} />)}
        </View>
      </View>
      <Field label="Explain it in a sentence" value={note} onChangeText={setNote} multiline style={{ minHeight: 70 }}
        hint={'How you spotted it, so the checks (and the next admin) learn. E.g. "7in = inches, 19YO = age: a sexual username, never a real name."'} />
      <Toggle label="Look for these words from now on" value={lookFor} onChange={setLookFor}
        hint="Checks new usernames, About me edits and messages on this site. Matches go to the moderation queue; nobody is suspended automatically." />
      {lookFor ? (
        <View style={{ gap: 8 }}>
          <Field label="Words to look for" value={pattern.text} onChangeText={(text) => { setPattern({ ...pattern, text }); setPreview({}); }}
            hint={'Also finds them spaced out, with dots, or with numbers for letters: DTF finds "d.t.f", "d t f" and "d7f".'} />
          <Segmented<LessonPattern['mode']> value={pattern.mode} onChange={(mode) => { setPattern({ ...pattern, mode }); setPreview({}); }} options={MODES} />
          {pattern.mode === 'shape' ? <Txt sub size={13}>"7in19YO" also finds "8in22yo" and "9 in 25 yo".</Txt> : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Btn size="sm" kind="secondary" icon="search" label="Who has these words now?" busy={preview.busy} disabled={!pattern.text.trim()} onPress={check} />
            {preview.scan ? <Txt size={14} style={{ flex: 1, minWidth: 200 }}>{scanLine(preview.scan)}</Txt> : null}
          </View>
          {preview.scan?.sample.length ? <Txt sub size={13}>{preview.scan.sample.slice(0, 8).map((s) => `${s.name} (${s.where}: "${s.found}")`).join(' · ')}</Txt> : null}
          <ErrorText error={preview.error} />
        </View>
      ) : null}
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" label="Save" busy={busy} disabled={!issues.length || !note.trim()} onPress={save} />
        <Btn size="sm" kind="secondary" label="Cancel" onPress={onCancel} />
      </View>
    </View>
  );
}

/** Everything taught on this site, newest first: turn off, change the words, share (platform admins), flag matches, delete. */
export function TeachAiPage({ api, siteId, onOpenMember }: { api: AdminApi; siteId: string; onOpenMember: (id: string) => void }) {
  const [data, setData] = useState<AdminLessons | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => { api.lessons(siteId).then(setData, (e) => setError(e instanceof ApiError ? e.message : 'Could not load.')); }, [api, siteId]);
  useEffect(() => { setData(null); load(); }, [load]);
  return (
    <View style={{ gap: 14 }}>
      <Notice tone="info" icon="shield" title="Teach WhatBox AI what it missed">
        <Txt size={15}>When you spot something the checks let through, open the member's profile and press "Missed by WhatBox AI" on their username, About me, a photo or a message. Say what's wrong in a sentence, and add words to look for if there are any.</Txt>
        <Txt size={15} style={{ marginTop: 6 }}>Words you add are checked on every new username, About me edit and message on this site, and matches go to the moderation queue for you to decide.{data?.aiExamples ? " Your examples are also sent with WhatBox AI's gawker check, so it learns what you mean." : ''} Lessons stay on this site.</Txt>
      </Notice>
      {note ? <Notice tone="success" icon="check">{note}</Notice> : null}
      <ErrorText error={error} />
      {!data ? <Loading /> : data.lessons.length === 0 ? (
        <Card><Txt sub>Nothing taught yet on this site.</Txt></Card>
      ) : data.lessons.map((l) => (
        <LessonCard key={l.id} api={api} siteId={siteId} l={l} canShare={data.canShare} onOpenMember={onOpenMember}
          onChanged={(msg) => { if (msg) setNote(msg); load(); }} />
      ))}
      {data?.shared.length ? (
        <View style={{ gap: 8 }}>
          <Txt bold>Shared by WhatBox with every site</Txt>
          <Txt sub size={13}>Words WhatBox looks for on all sites. Only the words are shared, never the member or the site they came from.</Txt>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {data.shared.map((s) => <Badge key={s.id} label={`"${s.pattern.text}"${s.pattern.mode === 'shape' ? ' (any numbers)' : ''} · ${s.issues.map(issueLabel).join(', ')}`} />)}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function LessonCard({ api, siteId, l, canShare, onOpenMember, onChanged }: {
  api: AdminApi; siteId: string; l: AiLessonView; canShare: boolean; onOpenMember: (id: string) => void; onChanged: (msg?: string) => void;
}) {
  const t = useTheme();
  const [editing, setEditing] = useState(false);
  const [pattern, setPattern] = useState<LessonPattern>(l.pattern ?? { text: '', mode: 'words' });
  const [note, setNote] = useState(l.note);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<LessonScan | null>(null);
  const run = async (what: string, f: () => Promise<unknown>, msg?: string) => {
    setBusy(what); setError(null);
    try { await f(); onChanged(msg); } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong.'); }
    setBusy(null);
  };
  const where = LESSON_WHERE.find((w) => w.value === l.where)?.label ?? l.where;
  return (
    <Card style={{ gap: 10, opacity: l.active ? 1 : 0.7 }}>
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        {l.photo ? <PhotoTile photo={l.photo} style={{ width: 90, height: 90 }} /> : null}
        <View style={{ flex: 1, minWidth: 220, gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <Txt bold>{where}</Txt>
            {l.issues.map((i) => <Badge key={i} label={issueLabel(i)} tone={i === 'underage' || i === 'scam' ? 'alert' : 'accent'} />)}
            {!l.active ? <Badge label="Off" tone="dark" /> : null}
            {l.shared ? <Badge label="Shared with every site" /> : null}
          </View>
          {l.example ? <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 10 }}><Txt size={15} numberOfLines={4}>"{l.example}"</Txt></View> : null}
          {editing ? (
            <Field label="Explanation" value={note} onChangeText={setNote} multiline style={{ minHeight: 60 }} />
          ) : <Txt size={15}>{l.note}</Txt>}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {l.memberName && l.memberId && l.memberName !== 'Deleted member' ? (
              <Pressable onPress={() => onOpenMember(l.memberId!)} accessibilityRole="button" accessibilityLabel={`Open ${l.memberName}'s profile`}>
                <Txt size={13} color={t.accent} bold>{l.memberName}</Txt>
              </Pressable>
            ) : l.memberName ? <Txt sub size={13}>{l.memberName}</Txt> : null}
            <Txt sub size={13}>
              {l.createdBy} · {relTime(l.createdAt)}
              {l.pattern ? ` · found ${l.hits === 1 ? 'once' : `${l.hits} times`} since${l.lastHitAt ? `, last ${relTime(l.lastHitAt)}` : ''}` : ''}
            </Txt>
          </View>
        </View>
      </View>
      {editing ? (
        <View style={{ gap: 8 }}>
          <Field label="Words to look for (empty = example only)" value={pattern.text} onChangeText={(text) => setPattern({ ...pattern, text })} />
          <Segmented<LessonPattern['mode']> value={pattern.mode} onChange={(mode) => setPattern({ ...pattern, mode })} options={MODES} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" label="Save" busy={busy === 'save'} onPress={() => run('save', async () => {
              await api.updateLesson(siteId, l.id, { note, pattern: pattern.text.trim() ? pattern : null });
              setEditing(false);
            })} />
            <Btn size="sm" kind="secondary" label="Cancel" onPress={() => { setEditing(false); setPattern(l.pattern ?? { text: '', mode: 'words' }); setNote(l.note); }} />
          </View>
        </View>
      ) : (
        <>
          {l.pattern ? (
            <Txt size={15}>Looks for <Txt bold size={15}>"{l.pattern.text}"</Txt>{l.pattern.mode === 'shape' ? ' with any numbers' : ''}</Txt>
          ) : <Txt sub size={14}>Example only: no words to look for.</Txt>}
          {scan ? (
            <View style={{ gap: 4 }}>
              <Txt size={14}>{scanLine(scan)}</Txt>
              {scan.sample.length ? <Txt sub size={13}>{scan.sample.slice(0, 8).map((s) => `${s.name} (${s.where}: "${s.found}")`).join(' · ')}</Txt> : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {l.pattern && l.active ? (
              scan && scan.count > 0
                ? <Btn size="sm" label={`Put ${scan.count === 1 ? 'them' : `all ${scan.count}`} up for review`} busy={busy === 'flag'}
                    onPress={() => run('flag', async () => { const r = await api.scanLesson(siteId, { id: l.id, apply: true }); setScan(null); onChanged(`${r.flagged ?? 0} member${r.flagged === 1 ? ' is' : 's are'} now waiting in the moderation queue (others were already there or marked fine).`); })} />
                : <Btn size="sm" kind="secondary" icon="search" label="Who has these words now?" busy={busy === 'scan'}
                    onPress={async () => { setBusy('scan'); try { setScan(await api.scanLesson(siteId, { id: l.id })); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not check.'); } setBusy(null); }} />
            ) : null}
            <Btn size="sm" kind="secondary" label="Edit" onPress={() => setEditing(true)} />
            <Btn size="sm" kind="secondary" label={l.active ? 'Turn off' : 'Turn on'} busy={busy === 'active'} onPress={() => run('active', () => api.updateLesson(siteId, l.id, { active: !l.active }))} />
            {canShare && l.pattern ? (
              <Btn size="sm" kind="secondary" label={l.shared ? 'Stop sharing' : 'Use on every site'} busy={busy === 'share'}
                onPress={() => run('share', () => api.updateLesson(siteId, l.id, { shared: !l.shared }), l.shared ? 'No longer shared.' : `Every site now looks for "${l.pattern!.text}". Only the words are shared.`)} />
            ) : null}
            <Btn size="sm" kind="danger" label="Delete" busy={busy === 'delete'} onPress={() => run('delete', () => api.deleteLesson(siteId, l.id), 'Deleted.')} />
          </View>
        </>
      )}
      <ErrorText error={error} />
    </Card>
  );
}
