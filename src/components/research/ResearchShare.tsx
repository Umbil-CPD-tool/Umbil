"use client";

import { useState } from "react";

export const ResearchShare = () => {
  const [copied, setCopied] = useState(false);

  const sharePage = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Umbil Research & Publications",
          text: "Research and publications from Umbil.",
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void sharePage()}
      className="btn btn--outline"
    >
      {copied ? "Link copied" : "Share this page"}
    </button>
  );
};
