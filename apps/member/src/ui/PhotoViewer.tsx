import type { PhotoView } from '@whatbox/core';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Dimensions, Image, Modal, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import { Icon, PhotoTile, useAppInsets } from './kit';

/** Only photos the viewer can actually see: locked, filtered (explicit) and "view on the website" stand-ins are skipped. */
export function viewablePhotos(photos: (PhotoView | undefined | null)[]): PhotoView[] {
  const seen = new Set<string>();
  return photos.filter((ph): ph is PhotoView => {
    if (!ph || ph.placeholder || seen.has(ph.id)) return false;
    seen.add(ph.id);
    return true;
  });
}

/** Left/right arrow keys on the web (ignored while typing). Escape too, when given. */
export function useArrowKeys(enabled: boolean, onPrev: () => void, onNext: () => void, onEscape?: () => void) {
  const ref = useRef({ onPrev, onNext, onEscape });
  ref.current = { onPrev, onNext, onEscape };
  useEffect(() => {
    if (!enabled || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); ref.current.onPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); ref.current.onNext(); }
      else if (e.key === 'Escape' && ref.current.onEscape) { e.preventDefault(); ref.current.onEscape(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/** Most a finger may drift and still count as a tap. Real taps on a phone roll a little. */
const TAP_SLOP = 24;
/** Least sideways travel that counts as a swipe. */
const SWIPE_MIN = 30;

/**
 * One touch handler for a photo with < >, so taps and swipes never fight each other (PR 84 had a
 * swipe handler and separate small arrow buttons; a tap that rolled a few pixels was dropped).
 * - Swipe left: next photo. Swipe right: previous photo.
 * - Tap near the left or right edge: previous / next. On phones the edge zones are about a third
 *   of the photo each, so a thumb can't miss the arrow; on bigger screens they hug the arrows, so a
 *   click on the photo still opens it.
 * - Tap anywhere else: `onTap` (open full size, or close the viewer).
 * The handler claims every touch and click on the photo. Buttons inside it (the arrows, the photo's
 * own "open" button) must not react to the pointer too, or one tap would count twice: give them
 * `pointerEvents: 'none'` (PhotoArrows does); they still work from the keyboard and screen readers.
 * Vertical drags are left to the page so it still scrolls.
 */
export function usePhotoGestures({ count, onPrev, onNext, onTap, phoneZone = 0.34 }: {
  count: number; onPrev: () => void; onNext: () => void; onTap?: () => void;
  /** Share of the width each side's tap zone covers on phones. */
  phoneZone?: number;
}) {
  const ref = useRef({ count, onPrev, onNext, onTap, phoneZone });
  ref.current = { count, onPrev, onNext, onTap, phoneZone };
  const view = useRef<ComponentRef<typeof View>>(null);
  // Where the photo sits across the screen, measured when a touch starts: the tap's position is
  // taken from the screen, since on the web the touch's own offsets are relative to whatever
  // element the finger landed on (the arrow, the badge, the image).
  const box = useRef({ x: 0, w: 0 });
  const measure = () => view.current?.measureInWindow((x, _y, w) => { if (w > 0) box.current = { x, w }; });
  const handlers = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderGrant: () => { measure(); },
    onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_, g) => {
      const { count: n, onPrev: prev, onNext: nxt, onTap: tap, phoneZone: share } = ref.current;
      const ax = Math.abs(g.dx), ay = Math.abs(g.dy);
      if (n > 1 && ax >= SWIPE_MIN && ax > ay) { if (g.dx < 0) nxt(); else prev(); return; }
      if (ax > TAP_SLOP || ay > TAP_SLOP) return;
      const { x, w } = box.current;
      const at = g.x0 - x;
      const phone = Dimensions.get('window').width < 700;
      const zone = n > 1 && w > 0 ? (phone ? w * share : 84) : 0;
      if (zone && at <= zone) prev();
      else if (zone && at >= w - zone) nxt();
      else tap?.();
    },
  }).panHandlers, []);
  return {
    ...handlers,
    ref: view,
    onLayout: () => measure(),
    // Web: the page still scrolls up and down, but the browser leaves sideways drags and double-tap zoom to us.
    style: Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none', WebkitTapHighlightColor: 'transparent' } as object) : undefined,
  };
}

/**
 * Round < and > buttons plus a "2 / 5" counter, laid over a photo. Nothing shows for a single photo.
 * Put them inside a usePhotoGestures view: on touch and mouse that view handles the taps;
 * the buttons stay for the keyboard and screen readers.
 */
export function PhotoArrows({ index, count, onPrev, onNext, size = 44 }: {
  index: number; count: number; onPrev: () => void; onNext: () => void; size?: number;
}) {
  if (count < 2) return null;
  const btn = (side: 'left' | 'right', label: string, icon: 'back' | 'next', onPress: () => void) => (
    <Pressable
      onPress={(e) => { e?.stopPropagation?.(); onPress(); }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      focusable
      style={({ pressed }) => ({
        position: 'absolute', [side]: 10, pointerEvents: 'none', top: '50%', marginTop: -size / 2,
        width: size, height: size, borderRadius: size / 2,
        backgroundColor: 'rgba(255,255,255,0.9)',
        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1,
        shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3,
      })}
    >
      <Icon name={icon} size={size * 0.5} color="#1C2321" stroke={2.6} />
    </Pressable>
  );
  return (
    <>
      {btn('left', 'Previous photo', 'back', onPrev)}
      {btn('right', 'Next photo', 'next', onNext)}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 12, alignSelf: 'center', left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ backgroundColor: 'rgba(10,14,13,0.62)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>{index + 1} / {count}</Text>
        </View>
      </View>
    </>
  );
}

/**
 * Full-screen photo with < > to step through the rest of `photos` (wraps around), swipe on phones,
 * and arrow keys / Escape on desktop. `photo` is the one that was tapped; null hides the viewer.
 */
export function PhotoViewer({ photo, photos, onClose, onChange, caption, actions }: {
  photo: PhotoView | null | undefined;
  photos?: PhotoView[];
  onClose: () => void;
  /** Called with the photo now showing, so the page behind can follow along. */
  onChange?: (p: PhotoView) => void;
  /** Optional line under the photo, e.g. the admin's "private · explicit". */
  caption?: (p: PhotoView) => ReactNode;
  /** Optional buttons in the top left for the photo showing, e.g. the admin's "Remove photo". */
  actions?: (p: PhotoView) => ReactNode;
}) {
  const list = useMemo(() => {
    const l = photos?.length ? photos : photo ? [photo] : [];
    return photo && !l.some((x) => x.id === photo.id) ? [photo, ...l] : l;
  }, [photos, photo]);
  // Which photo is showing, by id. It is set again only when a different photo is opened, never
  // when the page behind hands in a fresh `photos` list: the member profile rebuilds its list on
  // every render (onChange makes it render), which used to snap the viewer back to the photo first
  // tapped, so it only ever went one step right and back.
  const [showingId, setShowingId] = useState<string | undefined>(photo?.id);
  useEffect(() => { if (photo) setShowingId(photo.id); }, [photo?.id]);
  const found = list.findIndex((x) => x.id === showingId);
  const index = Math.max(0, found);
  const count = list.length;
  const latest = useRef({ list, index, onChange });
  latest.current = { list, index, onChange };
  // From the latest list and position, so quick taps between renders each count.
  const go = (d: number) => {
    const { list: l, index: i0, onChange: changed } = latest.current;
    if (l.length < 2) return;
    const i = (i0 + d + l.length) % l.length;
    latest.current.index = i;
    setShowingId(l[i].id);
    changed?.(l[i]);
  };
  const prev = () => go(-1);
  const next = () => go(1);
  const open = !!photo;
  // Clear of the phone's clock and camera cutout: at the top on most phones, down one side on iPhone Duo.
  const insets = useAppInsets();
  const top = 18 + insets.top;
  useArrowKeys(open, prev, next, onClose);
  // Full screen on a phone: the left and right 40% each step, so a thumb can't miss; the middle closes.
  const gestures = usePhotoGestures({ count, onPrev: prev, onNext: next, onTap: onClose, phoneZone: 0.4 });
  const phone = Dimensions.get('window').width < 700;
  const { style: gestureStyle, ...gestureHandlers } = gestures;
  const current = open ? list[index] ?? photo : null;
  const cap = current && caption ? caption(current) : null;
  const act = current && actions ? actions(current) : null;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,14,13,0.92)', paddingLeft: insets.left, paddingRight: insets.right }}>
      <View style={{ flex: 1 }}>
        <View {...gestureHandlers} accessibilityLabel="Close photo" style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24, paddingHorizontal: count > 1 ? 64 : 24 }, gestureStyle]}>
          {current?.url
            ? <Image source={{ uri: current.url }} resizeMode="contain" style={{ width: '100%', height: '100%', maxWidth: 1100 }} accessibilityIgnoresInvertColors />
            : current ? <PhotoTile photo={current} style={{ width: 320, height: 320 }} /> : null}
          <PhotoArrows index={index} count={count} onPrev={prev} onNext={next} size={phone ? 56 : 48} />
        </View>
        {cap ? (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: count > 1 ? 44 : 14, left: 0, right: 0, alignItems: 'center' }}>
            <View style={{ backgroundColor: 'rgba(10,14,13,0.62)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={{ color: '#fff', fontSize: 13 }}>{cap}</Text>
            </View>
          </View>
        ) : null}
        {act ? <View style={{ position: 'absolute', top, left: 18, right: 80, flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{act}</View> : null}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photo" style={{ position: 'absolute', top, right: 18, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" color="#1C2321" />
        </Pressable>
      </View>
      </View>
    </Modal>
  );
}
