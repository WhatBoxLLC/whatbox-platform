// A new password: the length rule is always in view and counts down while they type, and anything
// that will be refused shows in red right under the box.
import { PASSWORD_MIN, passwordProblem } from '@whatbox/core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field, Icon, Txt, useTheme } from './kit';

export function PasswordField({ label, value, onChange, error, email, siteName, onSubmit }: {
  label: string; value: string; onChange: (v: string) => void; error?: string | null; email?: string; siteName?: string; onSubmit?: () => void;
}) {
  const t = useTheme();
  const [show, setShow] = useState(false);
  const [left, setLeft] = useState(false); // they've moved on from the box, so a short password is now a mistake
  const problem = passwordProblem(value, { email, siteName });
  const more = PASSWORD_MIN - value.length;
  const shown = error ?? (value && problem && (left || more <= 0)
    ? more > 0 ? `Too short: use at least ${PASSWORD_MIN} characters (${more} more to go).` : problem
    : null);
  return (
    <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
      <Field label={label} value={value} onChangeText={onChange} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword"
        onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} onSubmitEditing={onSubmit} error={shown}
        hint={!value ? `At least ${PASSWORD_MIN} characters. A short phrase like "blue kettle sings" works well.` : more > 0 ? `At least ${PASSWORD_MIN} characters: ${more} more to go.` : undefined} />
      {value && !shown && !problem ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="check" size={16} color={t.accent} stroke={2.4} />
          <Txt size={13} color={t.accent}>Long enough</Txt>
        </View>
      ) : null}
      <Pressable role="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} hitSlop={12}
        style={{ position: 'absolute', top: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name={show ? 'eyeOff' : 'eye'} size={16} color={t.accent} />
        <Txt bold size={13} color={t.accent}>{show ? 'Hide' : 'Show'}</Txt>
      </Pressable>
    </View>
  );
}
