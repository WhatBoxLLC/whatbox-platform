// Which holiday look a member sees now, and what this device remembers about it: "closed" lasts until that
// holiday comes round again, "played" keeps the snow (or confetti...) to once a day and once per sign-in.
import { holidayOn, type Holiday } from '@whatbox/core';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { PLAYED } from './holiday-keys';
import { useSession } from './session';
import { storage } from './storage';

const CLOSED = 'whatbox.holiday.closed';

export function useHolidayLook(): { holiday: Holiday | null; playing: number; play: () => void; close: () => void } {
  const { me, site } = useSession();
  const today = new Date();
  const found = me ? holidayOn(today, site.holidays ?? [], me.member.country || 'US') : null;
  const day = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  const who = `${site.id}:${me?.member.id ?? ''}:${found?.code ?? ''}`;
  // New Year's runs over two years, so count its first day with the next one.
  const closedKey = `${who}:${today.getFullYear() + (found?.code === 'new_year' && today.getMonth() === 11 ? 1 : 0)}`;
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(0); // 0: nothing falling; each play gets a new number
  const code = found?.code;

  useEffect(() => {
    let live = true;
    setOpen(false); setPlaying(0);
    if (!code) return;
    (async () => {
      const [closed, played, still] = await Promise.all([
        storage.get(CLOSED), storage.get(PLAYED), AccessibilityInfo.isReduceMotionEnabled().catch(() => false),
      ]);
      if (!live || closed === closedKey) return;
      setOpen(true);
      // Phones and browsers set to reduce motion get the greeting only.
      if (still || played === `${who}:${day}`) return;
      storage.set(PLAYED, `${who}:${day}`);
      setPlaying(1);
    })();
    return () => { live = false; };
  }, [code, closedKey, who, day]);

  const play = useCallback(() => setPlaying((n) => n + 1), []);
  const close = useCallback(() => { setOpen(false); setPlaying(0); storage.set(CLOSED, closedKey); }, [closedKey]);
  return { holiday: open ? found : null, playing, play, close };
}
