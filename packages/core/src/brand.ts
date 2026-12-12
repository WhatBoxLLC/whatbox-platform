// A site's logo, favicon and app icon.
//
// Owners upload up to three images in Owner Admin > Settings > Logo and icons:
//  - the logo: the full wordmark, for the site header and announcement emails
//  - the app icon: a square mark (AfterH: the H in its circle). A full wordmark is unreadable at 16–32 px,
//    so icons never shrink the whole logo unless the logo is itself roughly square.
//  - a favicon (optional): a simpler mark for the browser tab, when the app icon has detail that
//    turns to a smudge at 16 px. Falls back to the app icon.
// From those the API makes every size the web and phones ask for (favicon.ico, 16/32/48 px tab icons,
// the 180 px Apple touch icon, 192/512 px PWA icons, a maskable icon, and a 1024 px store icon with no
// transparency). With nothing uploaded, icons are made from the site's two-ring mark in its own colors.
import type { BrandKind, PublicBrand, Site, SiteBrand, SiteTheme } from './types';

export const BRAND_KINDS: BrandKind[] = ['logo', 'icon', 'favicon'];

export const BRAND_DEFAULT_BACKGROUND = '#FFFFFF';

/** What Owner Admin tells owners to upload. */
export const BRAND_NOTES: Record<BrandKind, { label: string; note: string }> = {
  logo: {
    label: 'Logo',
    note: 'Your full logo, shown at the top of the public site, the member site and announcement emails. Best: a PNG at least 600 pixels wide on a transparent or plain white background (we clear a plain background for you).',
  },
  icon: {
    label: 'App icon',
    note: 'A square mark, not the whole logo: a full wordmark is too small to read on a phone screen or browser tab. Use the symbol part of your logo (for AfterH, the H in its circle), at least 512 × 512 pixels. We make the home-screen, PWA and app-store sizes from it. If your logo is already square, you can skip this.',
  },
  favicon: {
    label: 'Browser tab icon (optional)',
    note: 'Only if your app icon has small details that blur at 16 pixels. A simpler version of the same mark. Without one, the app icon is used.',
  },
};

/** Files served for every site. Sizes in pixels. */
export type BrandFile =
  | { file: 'logo.png'; kind: 'logo' }
  | { file: 'favicon.ico'; kind: 'ico' }
  | { file: string; kind: 'icon'; size: number; use: 'tab' | 'any' | 'apple' | 'maskable' | 'store' };

const ICON_FILES: Record<string, { size: number; use: 'tab' | 'any' | 'apple' | 'maskable' | 'store' }> = {
  'icon-16.png': { size: 16, use: 'tab' },
  'icon-32.png': { size: 32, use: 'tab' },
  'icon-48.png': { size: 48, use: 'tab' },
  'apple-touch-icon.png': { size: 180, use: 'apple' },
  'icon-192.png': { size: 192, use: 'any' },
  'icon-512.png': { size: 512, use: 'any' },
  'icon-maskable-512.png': { size: 512, use: 'maskable' },
  'app-icon-1024.png': { size: 1024, use: 'store' },
};

export const BRAND_FILES = ['logo.png', 'favicon.ico', ...Object.keys(ICON_FILES)];

export function brandFile(name: string): BrandFile | null {
  if (name === 'logo.png') return { file: name, kind: 'logo' };
  if (name === 'favicon.ico') return { file: name, kind: 'ico' };
  const f = ICON_FILES[name];
  return f ? { file: name, kind: 'icon', ...f } : null;
}

/** How a mark sits on an icon: how much of the square it fills, and the corner rounding we draw ourselves.
 *  Tab icons fill most of the square (every pixel counts at 16 px) on a softly rounded tile, so they read
 *  on light and dark browser tabs. Phones round app icons themselves, so those are full squares with room
 *  around the mark. Maskable (Android) icons keep the mark inside the 80% safe circle. */
export function iconLayout(use: 'tab' | 'any' | 'apple' | 'maskable' | 'store'): { fill: number; radius: number } {
  switch (use) {
    case 'tab': return { fill: 0.92, radius: 0.18 };
    case 'maskable': return { fill: 0.58, radius: 0 };
    default: return { fill: 0.74, radius: 0 };
  }
}

/** Which uploaded image a given icon is drawn from, or null for the two-ring fallback. */
export function iconSource(brand: SiteBrand | undefined, use: 'tab' | 'any' | 'apple' | 'maskable' | 'store'): 'icon' | 'favicon' | 'logo' | null {
  if (!brand) return null;
  if (use === 'tab' && brand.faviconKey) return 'favicon';
  if (brand.iconKey) return 'icon';
  if (brand.faviconKey) return 'favicon';
  // A roughly square logo works as an icon as it is; a wide wordmark doesn't.
  if (brand.logoKey && brand.logoAspect && brand.logoAspect <= 1.35 && brand.logoAspect >= 0.74) return 'logo';
  return null;
}

export function publicBrand(site: Site): PublicBrand {
  const b = site.theme.brand;
  return {
    v: b?.v ?? 0,
    ...(b?.logoKey ? { logo: { aspect: b.logoAspect ?? 3 } } : {}),
    icon: !!iconSource(b, 'any'),
    iconBackground: b?.iconBackground ?? BRAND_DEFAULT_BACKGROUND,
  };
}

/** The theme the public site and apps get: everything but the storage keys. */
export function publicTheme(theme: SiteTheme): SiteTheme {
  const { brand: _brand, ...rest } = theme;
  return rest;
}

/** The site's own public address, e.g. https://afterh.com. */
export function siteWebUrl(site: Site): string {
  const d = (site.domains.find((x) => !x.endsWith('.localhost')) ?? site.domains[0] ?? '').replace(/^www\./, '');
  if (!d) return '';
  return d.endsWith('.localhost') || d === 'localhost' ? `http://${d}:3000` : `https://${d}`;
}

/** An absolute link to a brand file on the public site, with the version so a new upload shows at once. */
export function brandUrl(site: Site, file: string): string {
  const base = siteWebUrl(site);
  return base ? `${base}/brand/${file}?v=${site.theme.brand?.v ?? 0}` : '';
}

/** The two-ring mark the sites used before any upload, as SVG, for icons made without one. */
export function ringMarkSvg(theme: Pick<SiteTheme, 'accent' | 'second'>, size = 1024): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 34 34">`
    + `<circle cx="13" cy="17" r="10" fill="none" stroke="${theme.accent}" stroke-width="3"/>`
    + `<circle cx="21" cy="17" r="10" fill="none" stroke="${theme.second}" stroke-width="3"/></svg>`;
}

export function validHex(c: string | undefined): c is string {
  return !!c && /^#[0-9a-f]{6}$/i.test(c);
}
