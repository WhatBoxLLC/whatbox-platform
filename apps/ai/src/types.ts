export type Rating = 'safe' | 'suggestive' | 'explicit';
export type ContactKind = 'email' | 'url' | 'phone' | 'handle' | 'qr';

// What a caller gets back for one photo. Nothing in it is stored by WhatBox AI.
export interface CheckResult {
  id: string; // for support only; not linked to any stored photo
  rating: Rating; // 'safe' when the adult check was not asked for
  adult: { checked: boolean; severity: number }; // Azure AI Content Safety "Sexual" severity, 0 to 7
  contact: {
    checked: boolean;
    found: boolean;
    kinds: ContactKind[];
    matches: { kind: ContactKind; text: string }[]; // what was found, so a moderator can see why
  };
  /** Sexual solicitation written on the photo (DTF, FWB, "send nudes"...), as short labels, never the text.
   *  Read from the same OCR text as the contact check, so it runs whenever contact does. */
  sexualText: { checked: boolean; found: boolean; labels: string[] };
  /** Swearing or slurs written on the photo, as labels ("f-word", "swearing", "insult", "slur"), never the words. */
  profanity: { checked: boolean; found: boolean; labels: string[] };
  /** The photo looks like a screenshot of a social app (apps: "Snapchat", "Instagram", "TikTok"...) or has a
   *  hashtag on it, either of which can lead members off the site. found is true for an app or a hashtag;
   *  cues also lists "phone screenshot" (a status bar), which alone doesn't count. */
  socialApp: { checked: boolean; found: boolean; apps: string[]; cues: string[] };
  /** How much the photo looks like a professional shoot (studio, model, stock). A hint toward fake profiles,
   *  only meaningful across all of a profile's photos. checked is false when not asked for or the model declined. */
  pro: { checked: boolean; score: number; cues: string[] };
  /** Dating sites for little people: does the main person show visible features of dwarfism or short stature
   *  (short arms and legs for the torso, a larger head for the body, much shorter than people or things around them)?
   *  view says how much of the body shows; a face-only photo can't tell. checked is false when not asked for or the model declined. */
  stature: { checked: boolean; view: StatureView; score: number; cues: string[] };
  ms: number;
}
export type StatureView = 'none' | 'face' | 'upper' | 'full' | 'group';
export interface StatureLook { view: StatureView; score: number; cues: string[] }

export interface Caller {
  id: string;
  name: string;
  keyHint: string;
  billable: boolean;
  rateCents: number; // per photo checked, only when billable
  perMinute: number;
  enabled: boolean;
  createdAt: string;
}

export interface UsageCounts { checks: number; flaggedAdult: number; flaggedContact: number }
export interface UsageRow extends UsageCounts { callerId: string; account: string }

export interface Store {
  callerByKeyHash(hash: string): Promise<Caller | null>;
  getCaller(id: string): Promise<Caller | null>;
  listCallers(): Promise<Caller[]>;
  // Inserts or updates. keyHash is only passed when the key is created or replaced.
  saveCaller(c: Caller, keyHash?: string): Promise<void>;
  addUsage(callerId: string, account: string, day: string, n: UsageCounts): Promise<void>;
  // Totals per caller and account for days in [sinceDay, untilDay).
  usage(sinceDay: string, untilDay: string): Promise<UsageRow[]>;
}

// The detection back end. Azure in the cloud; a stub for local dev and tests.
export interface Engines {
  name: string;
  adultSeverity(jpeg: Buffer): Promise<number>;
  readText(jpeg: Buffer): Promise<string>;
  /** 0 to 1: how professional the photo looks, with short visible cues. Null when no vision model is set up. */
  proLook(jpeg: Buffer): Promise<{ score: number; cues: string[] } | null>;
  /** 0 to 1: how likely the main person shows visible features of dwarfism or short stature. Null when no vision model is set up. */
  statureLook(jpeg: Buffer): Promise<StatureLook | null>;
  /** 0 to 1: how likely a dating-profile text or message is from a gawker or fetish account for the given niche.
   *  Null when no language model is set up. */
  gawkerLook(text: string, niche: Niche, examples?: TextExample[]): Promise<GawkerLook | null>;
}
/** Something a site's moderator flagged that the checks missed, with their note. Sent by the caller with each check; never stored here. */
export interface TextExample { text: string; label: string; note: string }

export type Niche = 'dwarfism' | 'disability';
export type GawkerCategory = 'none' | 'gawker' | 'fetish' | 'slur' | 'couple_third';
export interface GawkerLook { score: number; category: GawkerCategory; cues: string[] }

/** What a caller gets back for one text. Nothing in it is stored by WhatBox AI. */
export interface TextResult {
  id: string;
  /** true when any rule check below found something. */
  flagged: boolean;
  /** Contact details in the text; start/end are character positions so the caller can blank them out. */
  contact: { checked: boolean; found: boolean; kinds: Exclude<ContactKind, 'qr'>[]; matches: { kind: Exclude<ContactKind, 'qr'>; text: string; start: number; end: number }[] };
  /** Sexual solicitation or coded sexual wording, as short labels (DTF, FWB, penis size...). */
  sexualText: { checked: boolean; found: boolean; labels: string[] };
  /** Common romance-scam wording (gift cards, money transfer, crypto...), as short labels. */
  scam: { checked: boolean; found: boolean; labels: string[] };
  /** The username, when sent: why it reads as sexual (or null), and any contact details written into it. */
  name: { checked: boolean; found: boolean; sexual: string | null; contactKinds: Exclude<ContactKind, 'qr'>[] };
  /** Only when a niche is sent (dating sites for little people or people with disabilities). */
  gawker: { checked: boolean; score: number; category: GawkerCategory; cues: string[] };
  ms: number;
}
