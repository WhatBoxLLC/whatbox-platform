// About me is required on every site, at least ABOUT_MIN characters. The hint counts down until it's long enough.
import { ABOUT_MIN } from '@whatbox/core';
import { Field } from './kit';

export const aboutShort = (about: string) => about.trim().length < ABOUT_MIN;
export const ABOUT_SHORT_ERROR = `Write at least ${ABOUT_MIN} characters in About me so people know a little about you.`;

export function AboutField({ label, value, onChange, note }: { label: string; value: string; onChange: (v: string) => void; note: string }) {
  const left = ABOUT_MIN - value.trim().length;
  const hint = left > 0 ? `Required: at least ${ABOUT_MIN} characters (${left} more to go). ${note}` : note;
  return (
    <Field label={label} value={value} onChangeText={onChange} multiline numberOfLines={5} style={{ minHeight: 120, textAlignVertical: 'top' }}
      placeholder="What should people know about you?" hint={hint} />
  );
}
