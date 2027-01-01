import { NextRequest, NextResponse } from "next/server";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { parsePaperIdentifier } from "@/lib/mess-room/paperLookup";

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to look up papers." }, { status: 401 });
  }

  let body: { query?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const raw = typeof body.query === "string" ? body.query.trim() : "";
  const parsed = parsePaperIdentifier(raw);
  if (!parsed) {
    return NextResponse.json(
      { error: "Paste a PubMed URL, PMID (e.g. 34449189), or DOI (e.g. 10.1056/NEJMoa2107038)." },
      { status: 400 }
    );
  }

  try {
    if (parsed.kind === "pmid") {
      const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${encodeURIComponent(parsed.id)}&retmode=json`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) throw new Error("PubMed lookup unavailable.");
      const json = (await res.json()) as {
        result?: Record<string, { title?: string; fulljournalname?: string; source?: string; pubdate?: string }>;
      };
      const entry = json.result?.[parsed.id];
      if (!entry || !entry.title) {
        return NextResponse.json({ error: "Could not find a paper for that PubMed ID." }, { status: 404 });
      }
      const yearMatch = String(entry.pubdate ?? "").match(/\b(19|20)\d{2}\b/);
      return NextResponse.json({
        paper_title: entry.title.replace(/\.$/, "").trim().slice(0, 240),
        paper_journal: (entry.source || entry.fulljournalname || "").trim().slice(0, 140) || null,
        paper_year: yearMatch ? Number(yearMatch[0]) : null,
        paper_url: `https://pubmed.ncbi.nlm.nih.gov/${parsed.id}/`,
      });
    }

    // DOI lookup via Crossref public API
    const url = `https://api.crossref.org/works/${encodeURIComponent(parsed.id)}`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "UmbilMessRoom/1.0 (https://umbil.co.uk)",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Could not find a paper for that DOI." }, { status: 404 });
    }
    const json = (await res.json()) as {
      message?: {
        title?: string[];
        "short-container-title"?: string[];
        "container-title"?: string[];
        published?: { "date-parts"?: number[][] };
        "published-print"?: { "date-parts"?: number[][] };
        "published-online"?: { "date-parts"?: number[][] };
        URL?: string;
      };
    };
    const msg = json.message;
    const rawTitle = msg?.title?.[0]?.replace(/<[^>]+>/g, "").trim();
    if (!rawTitle) {
      return NextResponse.json({ error: "Could not extract title for that DOI." }, { status: 404 });
    }
    const journal =
      msg?.["short-container-title"]?.[0] || msg?.["container-title"]?.[0] || null;
    const year =
      msg?.published?.["date-parts"]?.[0]?.[0] ??
      msg?.["published-print"]?.["date-parts"]?.[0]?.[0] ??
      msg?.["published-online"]?.["date-parts"]?.[0]?.[0] ??
      null;

    return NextResponse.json({
      paper_title: rawTitle.slice(0, 240),
      paper_journal: journal ? journal.trim().slice(0, 140) : null,
      paper_year: typeof year === "number" && year >= 1900 && year <= 2100 ? year : null,
      paper_url: `https://doi.org/${parsed.id}`,
    });
  } catch (err) {
    console.error("[MessRoom] Paper lookup failed:", err);
    return NextResponse.json(
      { error: "Paper lookup timed out or was unavailable — you can still fill details manually." },
      { status: 502 }
    );
  }
}
