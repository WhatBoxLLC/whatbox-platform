// Renders a public page's body (see parseBody in @whatbox/core for the format admins type).
import { parseBody, parseInline } from '@whatbox/core';

export function Rich({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((r, i) => {
        if (r.type === 'bold') return <strong key={i}>{r.text}</strong>;
        if (r.type === 'link') {
          const external = /^https?:\/\//i.test(r.href);
          return <a key={i} href={r.href} {...(external ? { target: '_blank', rel: 'noopener' } : {})}>{r.text}</a>;
        }
        return r.text;
      })}
    </>
  );
}

export function Body({ body }: { body: string }) {
  return (
    <div className="prose">
      {parseBody(body).map((b, i) => {
        if (b.type === 'heading') return b.level === 2 ? <h2 key={i}><Rich text={b.text} /></h2> : <h3 key={i}><Rich text={b.text} /></h3>;
        if (b.type === 'list') {
          const items = b.items.map((t, j) => <li key={j}><Rich text={t} /></li>);
          return b.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
        }
        if (b.type === 'titled') return <div key={i} className="qa"><h3><Rich text={b.title} /></h3><p><Rich text={b.text} /></p></div>;
        return <p key={i}><Rich text={b.text} /></p>;
      })}
    </div>
  );
}
