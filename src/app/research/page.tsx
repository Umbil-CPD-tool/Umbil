import Link from "next/link";
import { BlogPostRow } from "@/app/blog/BlogPostRow";
import { ResearchEntryCard } from "@/components/research/ResearchEntryCard";
import { ResearchShare } from "@/components/research/ResearchShare";
import { listPublishedPostPreviews } from "@/lib/content/blogPosts";
import {
  RESEARCH_ABOUT_PARAGRAPHS,
  RESEARCH_BLOG_SLUGS,
  RESEARCH_CONTACT_EMAIL,
  RESEARCH_ENTRIES,
  RESEARCH_TALKS,
  byMostRecent,
  isJbimaPublicationUrl,
  postMentionsUmbilResearch,
} from "@/lib/content/research";
import { ORGANIZATION_ID, SITE_URL } from "@/lib/seo/siteSchema";

export const revalidate = 3600;

export default async function ResearchPage() {
  const posts = await listPublishedPostPreviews();
  const postsBySlug = new Map(posts.map((post) => [post.slug, post]));
  const researchEntries = byMostRecent(RESEARCH_ENTRIES);
  const talks = byMostRecent(RESEARCH_TALKS);
  const researchPosts = posts.filter((post) => {
    if ((RESEARCH_BLOG_SLUGS as readonly string[]).includes(post.slug)) return true;
    if (postMentionsUmbilResearch(post)) return true;
    return [...RESEARCH_ENTRIES, ...RESEARCH_TALKS].some((entry) => entry.relatedBlogSlugs?.includes(post.slug));
  });

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Umbil Research & Publications",
    url: `${SITE_URL}/research`,
    description:
      "Academic publications, conference presentations, and research writing from Umbil.",
    publisher: { "@id": ORGANIZATION_ID },
    hasPart: researchEntries.map((entry) => ({
      "@type": entry.links?.some((link) => isJbimaPublicationUrl(link.href)) ? "ScholarlyArticle" : "CreativeWork",
      name: entry.titles[0],
      author: entry.authors,
      publisher: entry.venue,
      datePublished: entry.year,
      url: entry.links?.[0]?.href ?? `${SITE_URL}/research#${entry.id}`,
    })),
  };

  return (
    <section className="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <div className="container" style={{ maxWidth: "860px", margin: "0 auto", paddingBottom: "40px" }}>
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--umbil-muted)] no-underline"
          >
            ← Back to Home
          </Link>
        </div>

        <header className="mb-8">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-[var(--umbil-brand-teal)]">
            Research & Publications
          </p>
          <h1 className="mb-4 text-4xl font-extrabold tracking-tight text-[var(--umbil-text)] md:text-5xl">
            About our research
          </h1>
        </header>

        <div className="card mb-8">
          <div className="card__body flex flex-col gap-4 p-6 md:p-8">
            {RESEARCH_ABOUT_PARAGRAPHS.map((paragraph) => (
              <p key={paragraph} className="text-[1.05rem] leading-relaxed text-[var(--umbil-text)]">
                {paragraph}
              </p>
            ))}
            <p className="text-[1.05rem] leading-relaxed text-[var(--umbil-text)]">
              If you’re a student or healthcare professional interested in getting involved in our research, we’d love to
              hear from you. Email us at{" "}
              <a href={`mailto:${RESEARCH_CONTACT_EMAIL}`} className="font-semibold text-[var(--umbil-brand-teal)] hover:underline">
                {RESEARCH_CONTACT_EMAIL}
              </a>{" "}
              or share this page with a friend or colleague who might be interested.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a href={`mailto:${RESEARCH_CONTACT_EMAIL}`} className="btn btn--primary">
                Email {RESEARCH_CONTACT_EMAIL}
              </a>
              <Link href="/mess-room" className="btn btn--outline">
                Find collaborators in the Mess Room →
              </Link>
              <ResearchShare />
            </div>
          </div>
        </div>

        <section className="mb-12">
          <div className="mb-5 border-b border-[var(--umbil-divider)] pb-3">
            <h2 className="text-2xl font-bold text-[var(--umbil-text)]">Research & Publications</h2>
          </div>
          <div className="flex flex-col gap-5">
            {researchEntries.map((entry) => (
              <ResearchEntryCard
                key={entry.id}
                entry={entry}
                relatedPosts={(entry.relatedBlogSlugs ?? [])
                  .map((slug) => postsBySlug.get(slug))
                  .filter((post): post is NonNullable<typeof post> => Boolean(post))}
              />
            ))}
          </div>
        </section>

        <section className="mb-12">
          <div className="mb-5 border-b border-[var(--umbil-divider)] pb-3">
            <h2 className="text-2xl font-bold text-[var(--umbil-text)]">Talks</h2>
            <p className="mt-2 max-w-2xl leading-relaxed text-[var(--umbil-muted)]">
              Invitations to speak about the work, with students, trainees and future clinicians.
            </p>
          </div>
          <div className="flex flex-col gap-5">
            {talks.map((entry) => (
              <ResearchEntryCard
                key={entry.id}
                entry={entry}
                relatedPosts={(entry.relatedBlogSlugs ?? [])
                  .map((slug) => postsBySlug.get(slug))
                  .filter((post): post is NonNullable<typeof post> => Boolean(post))}
              />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-5 border-b border-[var(--umbil-divider)] pb-3">
            <h2 className="text-2xl font-bold text-[var(--umbil-text)]">Clinical blogs and newsletters</h2>
            <p className="mt-2 max-w-2xl leading-relaxed text-[var(--umbil-muted)]">
              Updates from our weekly clinical writing that refer to the original research, conference presentations, and
              publications listed above.
            </p>
          </div>
          {researchPosts.length > 0 ? (
            <div>
              {researchPosts.map((post) => (
                <BlogPostRow key={post.id} post={post} headingLevel="h3" />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--umbil-divider)] p-6 text-[var(--umbil-muted)]">
              Research updates from the Umbil blog and newsletter will appear here as they are published.
            </p>
          )}
          <p className="mt-6">
            <Link href="/blog" className="font-semibold text-[var(--umbil-brand-teal)] hover:underline">
              Visit the Umbil blog <span aria-hidden="true">→</span>
            </Link>
          </p>
        </section>
      </div>
    </section>
  );
}
