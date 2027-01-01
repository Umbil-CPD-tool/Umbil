export type ParsedPaperId =
  | { kind: "pmid"; id: string }
  | { kind: "doi"; id: string };

const DOI_REGEX = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/;
const PUBMED_URL_REGEX = /pubmed\.ncbi\.nlm\.nih\.gov\/(\d{5,9})/i;
const BARE_PMID_REGEX = /^(?:pmid\s*[:#]?\s*)?(\d{6,9})$/i;

const trimTrailingPunctuation = (val: string): string =>
  val.replace(/[.,;)\]]+$/, "");

/**
 * Extracts a PubMed ID (PMID) or DOI from a pasted URL or citation identifier.
 */
export const parsePaperIdentifier = (raw: string): ParsedPaperId | null => {
  const input = raw.trim();
  if (!input) return null;

  const pmUrlMatch = input.match(PUBMED_URL_REGEX);
  if (pmUrlMatch?.[1]) {
    return { kind: "pmid", id: pmUrlMatch[1] };
  }

  const barePmid = input.match(BARE_PMID_REGEX);
  if (barePmid?.[1]) {
    return { kind: "pmid", id: barePmid[1] };
  }

  const doiMatch = input.match(DOI_REGEX);
  if (doiMatch?.[1]) {
    return { kind: "doi", id: trimTrailingPunctuation(doiMatch[1]) };
  }

  return null;
};
