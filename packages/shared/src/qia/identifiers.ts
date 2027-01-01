const IDENTIFIER_PATTERN =
  /@|nhs|chi\b|date of birth|\bdob\b|\b\d{3}\s?\d{3}\s?\d{4}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/i;

export const QIA_PII_WARNING =
  "Do not enter any patient-identifiable data (no names, dates of birth, or NHS/CHI numbers).";

export const textLooksIdentifiable = (value: string | null | undefined): boolean => {
  const text = String(value ?? "").trim();
  if (!text) return false;
  return IDENTIFIER_PATTERN.test(text);
};

export const firstIdentifiableField = (
  fields: Array<string | null | undefined>
): boolean => fields.some((field) => textLooksIdentifiable(field));
