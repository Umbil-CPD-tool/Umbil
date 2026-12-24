import Link from "next/link";
import type { PublicPostPreview } from "@/lib/content/blogPosts";
import { formatResearchDate, type ResearchEntry, type ResearchMedia } from "@/lib/content/research";

type ResearchEntryCardProps = {
  entry: ResearchEntry;
  relatedPosts: PublicPostPreview[];
};

const MediaFrame = ({ item, poster, fill }: { item: ResearchMedia; poster: boolean; fill?: boolean }) => (
  <figure className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--umbil-divider)] bg-white">
    <a href={encodeURI(item.src)} target="_blank" rel="noopener noreferrer" className={`block bg-white ${fill ? "min-h-48 flex-1" : ""}`}>
      <img
        src={encodeURI(item.src)}
        alt={item.alt}
        className={`w-full bg-white ${
          fill ? "h-full min-h-48 object-cover" : `aspect-[4/3] ${poster ? "object-contain" : "object-cover"}`
        }`}
      />
    </a>
    {item.caption && (
      <figcaption className="bg-[var(--umbil-bg)] px-3 py-2 text-sm text-[var(--umbil-muted)]">{item.caption}</figcaption>
    )}
  </figure>
);

const MediaStrip = ({ photographs, posters }: { photographs: ResearchMedia[]; posters: ResearchMedia[] }) => {
  const tiles = [
    ...photographs.map((item) => ({ item, poster: false })),
    ...posters.map((item) => ({ item, poster: true })),
  ];
  if (tiles.length === 0) return null;

  if (tiles.length === 1) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <MediaFrame item={tiles[0].item} poster={tiles[0].poster} />
      </div>
    );
  }

  const [lead, ...rest] = tiles;
  return (
    <div className={`grid items-stretch gap-3 ${rest.length > 1 ? "sm:grid-cols-[1.35fr_1fr]" : "sm:grid-cols-2"}`}>
      <div className={rest.length > 1 ? "sm:row-span-2" : undefined}>
        <MediaFrame item={lead.item} poster={lead.poster} fill={rest.length > 1} />
      </div>
      {rest.map((tile) => (
        <MediaFrame key={tile.item.src} item={tile.item} poster={tile.poster} />
      ))}
    </div>
  );
};

export const ResearchEntryCard = ({ entry, relatedPosts }: ResearchEntryCardProps) => {
  const posters = entry.posters ?? [];
  const photographs = entry.photographs ?? [];
  const links = entry.links ?? [];

  return (
    <article className="card" id={entry.id}>
      <div className="card__body flex flex-col gap-4 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--umbil-muted)]">
            {formatResearchDate(entry.date)}
          </p>
          {entry.recognition && (
            <span className="rounded-full bg-[var(--umbil-hover-bg)] px-3 py-1 text-xs font-semibold text-[var(--umbil-brand-teal)]">
              {entry.recognition}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-[var(--umbil-brand-teal)]">{entry.venue}</p>
          {entry.titles.map((title) => (
            <h3 key={title} className="text-xl font-bold leading-snug text-[var(--umbil-text)] md:text-2xl">
              {title.replace(/\.$/, "")}
            </h3>
          ))}
        </div>
        <p className="text-sm text-[var(--umbil-muted)]">
          {entry.presentation}
          {entry.authors ? <span> · {entry.authors.replace(/\.$/, "")}</span> : null}
        </p>
        <p className="leading-relaxed text-[var(--umbil-text)]">{entry.summary}</p>

        {entry.abstract && (
          <details className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] px-4 py-3">
            <summary className="cursor-pointer font-semibold text-[var(--umbil-text)]">Abstract</summary>
            <p className="mt-3 leading-relaxed text-[var(--umbil-muted)]">{entry.abstract}</p>
          </details>
        )}

        <MediaStrip photographs={photographs} posters={posters} />

        {(links.length > 0 || relatedPosts.length > 0) && (
          <div className="flex flex-col gap-3 border-t border-[var(--umbil-divider)] pt-4">
            {links.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--umbil-brand-teal)] hover:underline"
                  >
                    {link.label} <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            )}
            {relatedPosts.map((post) => (
              <p key={post.id} className="text-sm leading-relaxed text-[var(--umbil-muted)]">
                Related writing:{" "}
                <Link href={`/blog/${post.slug}`} className="font-semibold text-[var(--umbil-brand-teal)] hover:underline">
                  {post.title}
                </Link>
              </p>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};
