import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeepDive } from "@/components/deep-dive/deep-dive";
import { DeepDiveHeader } from "@/components/deep-dive/deep-dive-header";
import { HydrationMark } from "@/components/hydration-mark";
import { PROJECTS } from "@/content/projects";

/** Static 1200×630 previews in public/og, so link scrapers like LinkedIn get an image instantly. */
const OG_IMAGES = new Set(["overex", "authkit", "chatex", "renderex", "dsa"]);

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((x) => x.id === slug);
  if (!p) return {};
  return {
    title: `${p.name} — ${p.kind}`,
    description: p.tagline,
    alternates: { canonical: `/work/${p.id}` },
    openGraph: {
      title: `${p.name} — deep dive`,
      description: p.tagline,
      images: OG_IMAGES.has(p.id) ? [{ url: `/og/${p.id}.jpg`, width: 1200, height: 630 }] : undefined,
    },
  };
}

/** Standalone, shareable deep dive (hard loads and crawlers). */
export default async function WorkPage({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const p = PROJECTS.find((x) => x.id === slug);
  if (!p) notFound();
  return (
    <main id="main" className="px-2.5 pt-[84px] pb-10">
      <article className="glass-strong mx-auto w-[min(1080px,100%)] overflow-clip rounded-[24px]">
        <DeepDiveHeader id={p.id} mode="page" />
        <DeepDive project={p} />
      </article>
      <HydrationMark />
    </main>
  );
}
