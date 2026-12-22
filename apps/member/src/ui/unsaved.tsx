// Unsaved-changes tracking for admin and member forms: a Save button that is only enabled when something
// changed, an "Unsaved changes" / "Saved" label next to it, and a warning before leaving the page
// (closing the tab, switching tabs or sites, signing out) while any form still has unsaved edits.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { Btn, Icon, Txt, useTheme } from './kit';

const dirtyForms = new Set<string>();
const LEAVE_TEXT = 'You have unsaved changes. Leave without saving them?';

const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (!dirtyForms.size) return;
  e.preventDefault();
  e.returnValue = LEAVE_TEXT; // older browsers need it set; browsers show their own wording
};
let listening = false;
function syncListener() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if (dirtyForms.size && !listening) { window.addEventListener('beforeunload', onBeforeUnload); listening = true; }
  if (!dirtyForms.size && listening) { window.removeEventListener('beforeunload', onBeforeUnload); listening = false; }
}

// A part of a page (such as one Site settings tab) can ask to hear whether any form inside it has unsaved edits.
const ScopeCtx = createContext<((id: string, dirty: boolean) => void) | null>(null);

/** Calls `onDirty(true)` while any form inside has unsaved edits, and `onDirty(false)` once none do. */
export function UnsavedScope({ onDirty, children }: { onDirty: (dirty: boolean) => void; children: ReactNode }) {
  const ids = useRef(new Set<string>());
  const cb = useRef(onDirty);
  cb.current = onDirty;
  const report = useCallback((id: string, dirty: boolean) => {
    const before = ids.current.size > 0;
    if (dirty) ids.current.add(id); else ids.current.delete(id);
    const now = ids.current.size > 0;
    if (now !== before) cb.current(now);
  }, []);
  return <ScopeCtx.Provider value={report}>{children}</ScopeCtx.Provider>;
}

/** Marks this form as having unsaved edits while `dirty` is true, so leaving the page asks first. */
export function useUnsavedGuard(dirty: boolean) {
  const id = useId();
  const scope = useContext(ScopeCtx);
  useEffect(() => {
    if (dirty) dirtyForms.add(id); else dirtyForms.delete(id);
    syncListener();
    scope?.(id, dirty);
    return () => { dirtyForms.delete(id); syncListener(); scope?.(id, false); };
  }, [dirty, id, scope]);
}

function ask(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
  return window.confirm(LEAVE_TEXT);
}

/** Before switching away inside the admin: true when nothing is unsaved or the admin agrees to drop it. */
export function confirmLeave(): boolean {
  if (!dirtyForms.size) return true;
  if (!ask()) return false;
  dirtyForms.clear(); syncListener();
  return true;
}

/** Before a form's own Cancel or Back: asks only when that form has unsaved edits. */
export function confirmDiscard(dirty: boolean): boolean {
  return !dirty || ask();
}

/** "Unsaved changes" while dirty; "Saved" after a save, until the next edit. */
export function SaveState({ dirty, saved }: { dirty: boolean; saved?: boolean }) {
  const t = useTheme();
  if (dirty) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLiveRegion="polite">
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.alert }} />
        <Txt bold size={13} color={t.alert}>Unsaved changes</Txt>
      </View>
    );
  }
  return saved ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLiveRegion="polite">
      <Icon name="check" size={18} color={t.accent} stroke={2.4} />
      <Txt bold size={14} color={t.accent}>Saved</Txt>
    </View>
  ) : null;
}

/**
 * Tracks "Saved" for a form: true right after a successful save, false again as soon as the form
 * changes. Pass the form's current values (anything JSON-serializable).
 */
export function useSavedFlag(values: unknown) {
  const [saved, setSaved] = useState(false);
  const key = JSON.stringify(values);
  const last = useRef(key);
  useEffect(() => { if (key !== last.current) { last.current = key; setSaved(false); } }, [key]);
  return [saved, setSaved] as const;
}

/**
 * A Save button that is enabled only when something changed, with the save state beside it.
 * `onSave` returns false (or throws) when the save failed, so "Saved" isn't shown.
 */
export function SaveBar({ dirty, values, onSave, label = 'Save', size = 'sm', extra }: {
  dirty: boolean; values: unknown; onSave: () => Promise<boolean | void> | boolean | void; label?: string; size?: 'sm' | 'md'; extra?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useSavedFlag(values);
  useUnsavedGuard(dirty);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <Btn label={label} size={size} disabled={!dirty} busy={busy} onPress={async () => {
        setBusy(true);
        try { const ok = await onSave(); setSaved(ok !== false); } catch { setSaved(false); } finally { setBusy(false); }
      }} />
      {extra}
      <SaveState dirty={dirty} saved={saved} />
    </View>
  );
}
