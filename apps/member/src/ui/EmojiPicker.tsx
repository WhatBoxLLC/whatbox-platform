// Emoji picker for the chat and message composers (Jeff, Dec 15). Phones already have an emoji keyboard; this
// gives the web (and anyone who prefers it) a friendly, curated set. Sexual-innuendo emojis are left out on purpose.
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon, Txt, useTheme } from './kit';

const SETS: { label: string; emojis: string[] }[] = [
  { label: 'Smileys', emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '🙂', '😉', '😍', '🥰', '😘', '😎', '🤗', '🤩', '🥳', '😇', '🤔', '🤭', '😏', '😌', '😴', '🙃', '😬', '😢', '😭', '😤', '😮', '😱', '🥺', '😳', '🤪', '😜', '🫶'] },
  { label: 'Hearts', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '🩷', '💕', '💞', '💓', '💗', '💖', '💝', '❣️', '💔', '❤️‍🩹', '💌', '😻', '💐'] },
  { label: 'Hands', emojis: ['👍', '👎', '👏', '🙌', '🙏', '👋', '🤝', '✌️', '🤞', '👌', '🤙', '💪', '🫡', '🤷', '🙋', '💁'] },
  { label: 'Fun', emojis: ['🎉', '🎊', '🎂', '🎁', '🎈', '✨', '🌟', '⭐', '🔥', '💯', '🎶', '🎵', '🎤', '🎮', '🎲', '🎳', '⚽', '🏈', '🏀', '🎾', '🏖️', '🏕️', '🎬', '📚', '✈️', '🚗', '🏠', '📍', '📅', '☀️', '🌈', '🌙'] },
  { label: 'Food', emojis: ['☕', '🍵', '🍺', '🍷', '🍸', '🥂', '🍕', '🍔', '🌮', '🌯', '🍣', '🍜', '🥗', '🍝', '🥞', '🧇', '🍳', '🍰', '🧁', '🍩', '🍪', '🍦', '🍓', '🍎'] },
  { label: 'Nature', emojis: ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🦁', '🐴', '🦋', '🐝', '🌸', '🌻', '🌹', '🌷', '🌲', '🌵', '🍂', '❄️', '🌊'] },
];

/** The smiley button that opens and closes the panel. */
export function EmojiToggle({ open, onPress, size = 46 }: { open: boolean; onPress: () => void; size?: number }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Close emojis' : 'Add an emoji'} accessibilityState={{ expanded: open }} onPress={onPress}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: open ? t.accentSoft : 'transparent' }}>
      <Icon name={open ? 'x' : 'smile'} size={24} color={open ? t.accent : t.sub} stroke={2} />
    </Pressable>
  );
}

/** A tab per set and a grid of emojis. onPick inserts one; the panel stays open so several can be added. */
export function EmojiPanel({ onPick }: { onPick: (emoji: string) => void }) {
  const t = useTheme();
  const [set, setSet] = useState(0);
  return (
    <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, backgroundColor: t.surface, overflow: 'hidden' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 6, gap: 4 }} style={{ borderBottomWidth: 1, borderColor: t.line }}>
        {SETS.map((s, i) => (
          <Pressable key={s.label} accessibilityRole="tab" accessibilityState={{ selected: i === set }} onPress={() => setSet(i)}
            style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', borderBottomWidth: 2, borderColor: i === set ? t.accent : 'transparent' }}>
            <Txt size={14} bold={i === set} color={i === set ? t.accent : t.sub}>{s.label}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 6, maxHeight: 180 }}>
        {SETS[set].emojis.map((e) => (
          <Pressable key={e} accessibilityRole="button" accessibilityLabel={`Add ${e}`} onPress={() => onPick(e)}
            style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: pressed ? t.ground : 'transparent' })}>
            <Text style={{ fontSize: 24 }}>{e}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Puts the emoji where the cursor is (or at the end), and returns the new text and cursor. */
export function insertEmoji(text: string, sel: { start: number; end: number } | null, emoji: string): { text: string; cursor: number } {
  const start = sel ? Math.min(sel.start, text.length) : text.length;
  const end = sel ? Math.min(Math.max(sel.end, start), text.length) : text.length;
  return { text: text.slice(0, start) + emoji + text.slice(end), cursor: start + emoji.length };
}
