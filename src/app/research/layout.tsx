import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Research & Publications",
  description:
    "Academic publications, conference presentations, and research writing from Umbil, a clinician-designed AI clinical workflow companion.",
  alternates: { canonical: "https://umbil.co.uk/research" },
  openGraph: {
    title: "Umbil Research & Publications",
    description:
      "Academic publications, conference presentations, and research writing from Umbil.",
    url: "https://umbil.co.uk/research",
  },
};

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
