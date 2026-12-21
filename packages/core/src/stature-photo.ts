// DateALittle (Jeff, Dec 21 2026): "look at big heads and maybe consider them little people, and anybody who's not,
// flag them for review". WhatBox AI looks at each public photo for visible features of dwarfism or short stature
// (short limbs for the torso, a larger head for the body, much shorter than people and things around them). A member
// whose photos show enough of their body to tell, and none of them look like a little person, goes to the review queue.
// Review only: nothing is hidden or suspended, and an admin decides. Pure functions, unit tested in test/stature-photo.test.ts.
import { formatHeight } from './rules';
import type { NicheFlag } from './niche';
import type { Member, Photo, Site } from './types';

export type StatureView = 'none' | 'face' | 'upper' | 'full' | 'group';
export interface StatureLook { view: StatureView; score: number; cues: string[] }

/** WhatBox AI's 0-1 "looks like a little person" score. At or above SHOWS a photo counts as showing short stature;
 *  at or below NOT_SHOWN (with enough of the body in view) it counts as an average-height look. In between: can't tell. */
export const STATURE_PHOTO = { SHOWS: 0.6, NOT_SHOWN: 0.3 };
/** Views where body proportions can be judged. Face-only, group and no-person photos can't tell either way. */
const BODY_VIEWS = new Set<StatureView>(['upper', 'full']);

/** On for sites whose niche is dwarfism (DateALittle). */
export const statureCheckOn = (site: Site) => site.settings.niche?.kind === 'dwarfism';

/** The photos that count: the member's main and public photos that aren't rejected. Private photos are never sent. */
export const statureCheckPhotos = (photos: Photo[]) => photos.filter((p) => (p.kind === 'main' || p.kind === 'public') && p.status !== 'rejected');

/**
 * The review flag, or null. Raised when at least one counted photo shows the body (upper or full) with an
 * average-height look, and no counted photo shows short stature. Members who say they're a little person (or name a
 * dwarfism type) get "Says little person, but..." (medium risk); everyone else gets the plain wording (low risk).
 */
export function photoStatureFlag(site: Site, m: Pick<Member, 'fields'>, photos: Photo[]): NicheFlag | null {
  if (!statureCheckOn(site)) return null;
  const scored = statureCheckPhotos(photos).filter((p) => p.aiStature);
  if (!scored.length) return null;
  if (scored.some((p) => p.aiStature!.score >= STATURE_PHOTO.SHOWS)) return null;
  const average = scored.filter((p) => BODY_VIEWS.has(p.aiStature!.view) && p.aiStature!.score <= STATURE_PHOTO.NOT_SHOWN);
  if (!average.length) return null;
  const stature = typeof m.fields.stature === 'string' ? m.fields.stature : undefined;
  const type = typeof m.fields.dwarfism_type === 'string' ? m.fields.dwarfism_type : undefined;
  const namesType = !!type && type !== 'Not sure / no diagnosis' && type !== 'Prefer not to say';
  const claims = stature === 'Little person' || (namesType && stature !== 'Average height');
  const h = typeof m.fields.height === 'number' ? m.fields.height : undefined;
  return {
    code: 'photo_stature',
    reason: claims ? "Says little person, but photos don't show dwarfism or short stature" : "Photos don't show dwarfism or short stature",
    signals: [
      `Stature: ${stature ?? 'not answered'}${type ? `; type of dwarfism: ${type}` : ''}${h ? `; height: ${formatHeight(h, 'imperial')}` : ''}`,
      // kept the same as photos come and go, so "Looks fine" sticks; the photos' own notes show on the admin profile
      'WhatBox AI: photos that show the body have average-height proportions; none look like a little person',
    ],
  };
}
