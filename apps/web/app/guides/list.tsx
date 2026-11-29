import type { ContentPage } from '@whatbox/core';

export function ArticleCards({ articles, hideCategory }: { articles: ContentPage[]; hideCategory?: boolean }) {
  return (
    <div className="cols">
      {articles.map((g) => (
        <article className="card guide" key={g.slug}>
          {g.category && !hideCategory ? <span className="eyebrow small">{g.category}</span> : null}
          <h3><a href={`/${g.slug}`}>{g.title}</a></h3>
          <p className="muted" style={{ margin: 0 }}>{g.summary}</p>
        </article>
      ))}
    </div>
  );
}
