// Which holiday look a member sees now. The signed-in layout runs it (HolidayProvider): the snow (or confetti...)
// plays once per visit on whatever page they open first, and Discover shows the greeting. This device remembers a
// closed greeting until that holiday comes round again. The Like buttons stay dressed all day either way.
import { holidayOn, type Holiday } from '@whatbox/core';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { visit } from './holiday-visit';
import { useSession } from './session';
import { storage } from './storage';

const CLOSED = 'whatbox.holiday.closed';
/** Away for longer than this and coming back counts as a new visit. */
const NEW_VISIT_MS = 30 * 60_000;

/** Today's holiday for this member, or null. */
export function useHoliday(): Holiday | null {
  const { me, site } = useSession();
  return me ? holidayOn(new Date(), site.holidays ?? [], me.member.country || 'US', me.member.region) : null;
}

export interface HolidayLook {
  /** Today's holiday while its greeting is open. */
  greeting: Holiday | null;
  /** 0: nothing falling. Each play gets a new number. */
  playing: number;
  play: () => void;
  stop: () => void;
  close: () => void;
}

const LookContext = createContext<HolidayLook>({ greeting: null, playing: 0, play() {}, stop() {}, close() {} });
export const HolidayProvider = LookContext.Provider;
export const useHolidayLook = () => useContext(LookContext);

/** For the signed-in layout only. `hold` keeps the effect back, on pages where it would get in the way. */
export function useHolidayVisit(hold: boolean): HolidayLook {
  const { me, site } = useSession();
  const found = useHoliday();
  const code = found?.code;
  const today = new Date();
  const who = `${site.id}:${me?.member.id ?? ''}:${code ?? ''}`;
  // New Year's runs over two years, so count its first day with the next one.
  const closedKey = `${who}:${today.getFullYear() + ((code === 'new_year' || code === 'hogmanay') && today.getMonth() === 11 ? 1 : 0)}`;
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(0);
  const [visits, setVisits] = useState(0);

  useEffect(() => {
    let left = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left = Date.now();
      else if (s === 'active' && left) {
        if (Date.now() - left > NEW_VISIT_MS) { visit.played = ''; setVisits((n) => n + 1); }
        left = 0;
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let live = true;
    setOpen(false); setPlaying(0);
    if (code) storage.get(CLOSED).then((closed) => { if (live) setOpen(closed !== closedKey); });
    return () => { live = false; };
  }, [code, closedKey]);

  useEffect(() => {
    if (hold) { setPlaying(0); return; }
    if (!open || visit.played === who) return;
    let live = true;
    // Phones and browsers set to reduce motion get the greeting only.
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return;
      visit.played = who;
      if (!still) setPlaying((n) => n + 1);
    });
    return () => { live = false; };
  }, [open, hold, who, visits]);

  const play = useCallback(() => setPlaying((n) => n + 1), []);
  const stop = useCallback(() => setPlaying(0), []);
  const close = useCallback(() => { setOpen(false); setPlaying(0); storage.set(CLOSED, closedKey); }, [closedKey]);
  return { greeting: open ? found : null, playing, play, stop, close };
}
