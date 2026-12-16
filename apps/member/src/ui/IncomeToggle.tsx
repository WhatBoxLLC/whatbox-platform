import { INCOME_KEY, type ProfileFieldDef } from '@whatbox/core';
import { Toggle } from './kit';

/** "Show my income on my profile": off by default. Hidden, it still counts when others filter Browse by income. */
export function IncomeToggle({ fields, value, onChange }: { fields: ProfileFieldDef[]; value: boolean; onChange: (v: boolean) => void }) {
  if (!fields.some((f) => f.key === INCOME_KEY)) return null;
  return (
    <Toggle label="Show my income on my profile"
      hint="Off: your income stays private. It still counts when members filter Browse by income, so you show up for people looking for your range."
      value={value} onChange={onChange} />
  );
}
