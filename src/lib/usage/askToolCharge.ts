/** Chat revisions of an existing draft reuse the original generation and do not spend another tool credit. */
export const shouldChargeAskToolGeneration = (toolMode: boolean, revisingDraft: boolean): boolean =>
  toolMode && !revisingDraft;
