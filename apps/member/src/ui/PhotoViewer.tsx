import type { PhotoView } from '@whatbox/core';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Modal, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import { Icon, PhotoTile } from './kit';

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

/** Horizontal swipe handlers: swipe left for the next photo, right for the previous. Taps still reach children. */
export function useSwipe(onPrev: () => void, onNext: () => void) {
  const ref = useRef({ onPrev, onNext });
  ref.current = { onPrev, onNext };
  return useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, g) => {
      if (g.dx <= -40) ref.current.onNext();
      else if (g.dx >= 40) ref.current.onPrev();
    },
  }).panHandlers, []);
}

/** Round < and > buttons plus a "2 / 5" counter, laid over a photo. Nothing shows for a single photo. */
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
      style={({ pressed }) => ({
        position: 'absolute', [side]: 10, top: '50%', marginTop: -size / 2,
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
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (photo) setIndex(Math.max(0, list.findIndex((x) => x.id === photo.id)));
  }, [photo, list]);
  const count = list.length;
  const go = (d: number) => {
    if (count < 2) return;
    const i = (index + d + count) % count;
    setIndex(i);
    onChange?.(list[i]);
  };
  const prev = () => go(-1);
  const next = () => go(1);
  const open = !!photo;
  useArrowKeys(open, prev, next, onClose);
  const swipe = useSwipe(prev, next);
  const current = open ? list[index] ?? photo : null;
  const cap = current && caption ? caption(current) : null;
  const act = current && actions ? actions(current) : null;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View {...swipe} style={{ flex: 1, backgroundColor: 'rgba(10,14,13,0.92)' }}>
        <Pressable onPress={onClose} accessibilityLabel="Close photo" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24, paddingHorizontal: count > 1 ? 64 : 24 }}>
          {current?.url
            ? <Image source={{ uri: current.url }} resizeMode="contain" style={{ width: '100%', height: '100%', maxWidth: 1100 }} accessibilityIgnoresInvertColors />
            : current ? <PhotoTile photo={current} style={{ width: 320, height: 320 }} /> : null}
        </Pressable>
        <PhotoArrows index={index} count={count} onPrev={prev} onNext={next} size={48} />
        {cap ? (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: count > 1 ? 44 : 14, left: 0, right: 0, alignItems: 'center' }}>
            <View style={{ backgroundColor: 'rgba(10,14,13,0.62)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={{ color: '#fff', fontSize: 13 }}>{cap}</Text>
            </View>
          </View>
        ) : null}
        {act ? <View style={{ position: 'absolute', top: 18, left: 18, right: 80, flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{act}</View> : null}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photo" style={{ position: 'absolute', top: 18, right: 18, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" color="#1C2321" />
        </Pressable>
      </View>
    </Modal>
  );
}
