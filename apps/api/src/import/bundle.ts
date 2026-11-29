// The hand-off format between an extractor (reads an old site's database) and the loader
// (writes one site's database on the new platform). A bundle is a folder:
//
//   info.json            where it came from and counts, no member data
//   members.ndjson       one SrcMember per line
//   relations.ndjson     likes, favorites, blocks, views, private photo access, messages
//   photos/<file>.jpg    photo files, already re-encoded (metadata stripped)
//
// A bundle holds member email addresses and messages in plain text, like the backup it came from.
// Keep it only in the private "imports" storage container or a temporary folder, never in git.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { MemberNetwork } from '@whatbox/core';
import type { Gender, PhotoKind } from '@whatbox/core';

export type SourceKind = 'aspnetdating' | 'skadate';
export type SrcGender = Gender | 'couple';

export interface SrcPhoto {
  file: string; // name inside photos/
  kind: PhotoKind;
  approved: boolean;
  explicit: boolean;
  createdAt: string;
}

/** As the old site had it. The loader turns it into a town on the new platform, never an address. */
export interface SrcLocation { country?: string; region?: string; city?: string; postal?: string; lat?: number; lng?: number }

export interface SrcMember {
  key: string; // "<source>:<old id>", used only to connect relations inside one run
  email: string;
  username: string; // the public name members knew them by; real names are not carried over
  /** The old site made the username up (SkaDate does, e.g. "h6jm"); the member never chose it. */
  usernameGenerated?: boolean;
  gender: SrcGender | null;
  seeking: SrcGender[];
  birthDate?: string; // YYYY-MM-DD
  ageMin?: number;
  ageMax?: number;
  location: SrcLocation;
  about: string;
  fields: Record<string, string | string[] | number>;
  createdAt: string;
  lastActiveAt: string;
  /** Things a moderator should look at, e.g. "not_approved" or "spam_suspected" on the old site.
   *  "dead_signup": never really used the old site (left within the hour, no messages, unverified...). */
  flags: string[];
  photos: SrcPhoto[];
  /** Countries and VPN/hosting networks the old site logged them signing in from. Derived; never the IPs. */
  network?: MemberNetwork;
  /** Accounts that signed up from the same address within 30 days (3+ looks like a farm). Count only. */
  sharedSignup?: number;
}

export type SrcRelation =
  | { type: 'like' | 'favorite' | 'block' | 'view' | 'access'; from: string; to: string; at: string }
  | { type: 'message'; id: string; from: string; to: string; at: string; body: string; read: boolean };

export interface BundleInfo {
  source: SourceKind;
  /** The one site this bundle may be loaded into. The loader refuses any other. */
  site: string;
  extractedAt: string;
  counts: Record<string, number>;
  /** Left behind on purpose, by reason (deleted accounts, couples, photos over the limit...). */
  skipped: Record<string, number>;
}

export interface Bundle { dir: string; info: BundleInfo; members: SrcMember[]; relations: SrcRelation[] }

export function bump(rec: Record<string, number>, key: string, by = 1) { rec[key] = (rec[key] ?? 0) + by; }

export async function prepareBundleDir(dir: string) { await mkdir(join(dir, 'photos'), { recursive: true, mode: 0o700 }); }

export async function writeBundle(dir: string, info: BundleInfo, members: SrcMember[], relations: SrcRelation[]) {
  await prepareBundleDir(dir);
  const nd = (rows: unknown[]) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  await writeFile(join(dir, 'members.ndjson'), nd(members), { mode: 0o600 });
  await writeFile(join(dir, 'relations.ndjson'), nd(relations), { mode: 0o600 });
  await writeFile(join(dir, 'info.json'), JSON.stringify(info, null, 2) + '\n', { mode: 0o600 });
}

export async function readBundle(dir: string): Promise<Bundle> {
  const lines = async (f: string) => (await readFile(join(dir, f), 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return {
    dir,
    info: JSON.parse(await readFile(join(dir, 'info.json'), 'utf8')),
    members: await lines('members.ndjson'),
    relations: await lines('relations.ndjson'),
  };
}

export const photoPath = (b: { dir: string }, file: string) => join(b.dir, 'photos', file);
