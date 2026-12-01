// Events and regional groups share one tab. On sites with groups on, this switches between them.
import { router } from 'expo-router';
import { useSession } from '../lib/session';
import { Segmented } from './kit';

export function EventsGroupsSwitch({ value }: { value: 'events' | 'groups' }) {
  const { site } = useSession();
  if (!site.groups) return null;
  return (
    <Segmented
      value={value}
      onChange={(v) => { if (v !== value) router.replace(v === 'groups' ? '/groups' : '/events'); }}
      options={[{ value: 'events', label: 'Events' }, { value: 'groups', label: 'Groups' }]}
    />
  );
}
