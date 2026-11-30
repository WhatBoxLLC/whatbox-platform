// Turning a public page's plain-text body into blocks, and the small SEO helpers the public site uses.
// The body format is what site admins type in Owner Admin:
//   "## Heading" or "### Smaller heading" on its own line
//   lines starting with "- " make a bulleted list
//   a block whose first line is a short title (a question, or no full stop) followed by more lines is a titled card / Q&A
//   [link text](https://example.com) or [link text](/another-page) anywhere makes a link, **text** makes bold
// Blocks are separated by a blank line.
import type { ContentPage } from './types';

export type BodyBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'titled'; title: string; text: string }
  | { type: 'paragraph'; text: string };

export type Inline = { type: 'text'; text: string } | { type: 'bold'; text: string } | { type: 'link'; text: string; href: string };

export function parseBody(body: string): BodyBlock[] {
  const out: BodyBlock[] = [];
  for (const raw of body.replace(/\r\n/g, '\n').split(/\n\s*\n+/)) {
    const block = raw.trim();
    if (!block) continue;
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const h = /^(#{2,3})\s+(.*)$/.exec(lines[0]);
    if (h) {
      out.push({ type: 'heading', level: h[1].length as 2 | 3, text: h[2] });
      if (lines.length > 1) out.push(...parseBody(lines.slice(1).join('\n')));
      continue;
    }
    if (lines.every((l) => /^\d+\.\s/.test(l))) { out.push({ type: 'list', ordered: true, items: lines.map((l) => l.replace(/^\d+\.\s+/, '')) }); continue; }
    if (lines.every((l) => l.startsWith('- '))) { out.push({ type: 'list', items: lines.map((l) => l.slice(2).trim()) }); continue; }
    if (lines.length > 1 && lines.slice(1).every((l) => l.startsWith('- '))) {
      out.push({ type: 'paragraph', text: lines[0] }, { type: 'list', items: lines.slice(1).map((l) => l.slice(2).trim()) });
      continue;
    }
    if (lines.length > 1 && lines[0].length <= 120 && !/[.!:]$/.test(lines[0])) {
      out.push({ type: 'titled', title: lines[0], text: lines.slice(1).join(' ') });
      continue;
    }
    out.push({ type: 'paragraph', text: lines.join(' ') });
  }
  return out;
}

/** Splits text into plain, bold and link runs. Only http(s), mailto and site-relative links are kept. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) });
    if (m[3] !== undefined) out.push({ type: 'bold', text: m[3] });
    else if (/^(https?:\/\/|mailto:|\/(?!\/))/i.test(m[2])) out.push({ type: 'link', text: m[1], href: m[2] });
    else out.push({ type: 'text', text: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) });
  return out;
}

export const plainText = (text: string) => parseInline(text).map((r) => r.text).join('');

/** URL part for a category name: "Getting started" -> "getting-started". */
export const categorySlug = (name: string) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Published guide articles, grouped by category in first-seen order. */
export function articleCategories(pages: ContentPage[]): { name: string; slug: string; articles: ContentPage[] }[] {
  const groups = new Map<string, { name: string; slug: string; articles: ContentPage[] }>();
  for (const p of pages) {
    if (p.placement !== 'guides') continue;
    const name = p.category?.trim() || 'Guides';
    const slug = categorySlug(name);
    if (!groups.has(slug)) groups.set(slug, { name, slug, articles: [] });
    groups.get(slug)!.articles.push(p);
  }
  return [...groups.values()];
}

/** Up to `n` articles to suggest after `page`: its chosen related slugs first, then the same category, then anything. */
export function relatedArticles(page: ContentPage, pages: ContentPage[], n = 3): ContentPage[] {
  const guides = pages.filter((p) => p.placement === 'guides' && p.slug !== page.slug);
  const bySlug = new Map(guides.map((p) => [p.slug, p]));
  const picked: ContentPage[] = [];
  const add = (p?: ContentPage) => { if (p && !picked.includes(p) && picked.length < n) picked.push(p); };
  for (const s of page.related ?? []) add(bySlug.get(s));
  for (const p of guides) if (p.category && p.category === page.category) add(p);
  for (const p of guides) add(p);
  return picked;
}

/** Question-and-answer pairs in a page (titled blocks whose title ends with "?"), for FAQPage markup. */
export function faqPairs(page: ContentPage): { q: string; a: string }[] {
  return parseBody(page.body).flatMap((b) => (b.type === 'titled' && b.title.trim().endsWith('?') ? [{ q: plainText(b.title), a: plainText(b.text) }] : []));
}

/** Rough reading time in minutes. */
export const readingMinutes = (page: ContentPage) => Math.max(1, Math.round(page.body.split(/\s+/).length / 220));

/** A starter page before it gets its timestamps. */
export type PageDraft = Omit<ContentPage, 'updatedAt' | 'published'> & { published?: boolean };

/** Shorthand for a guide article: dedents the body so it can be written as an indented template string. */
export function article(d: Omit<PageDraft, 'kind' | 'placement' | 'body'> & { body: string }): PageDraft {
  const lines = d.body.replace(/^\n+|\s+$/g, '').split('\n');
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length));
  return { kind: 'article', placement: 'guides', ...d, body: lines.map((l) => l.slice(indent)).join('\n') };
}
