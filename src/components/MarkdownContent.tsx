"use client";

// React stays in scope for the unit test runner, which compiles JSX in classic mode.
import React, { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const REMARK_PLUGINS = [remarkGfm];

/** Wide clinical tables scroll sideways inside the bubble instead of stretching it. */
const SCROLLABLE_TABLE_COMPONENTS: Components = {
  table: ({ ...props }) => (
    <div className="table-scroll-wrapper">
      <table {...props} />
    </div>
  ),
};

type MarkdownContentProps = {
  content: string;
  scrollableTables?: boolean;
};

/**
 * Parsing markdown is the expensive part of a chat bubble. While an answer streams in,
 * the whole thread re-renders many times a second, so memo lets every bubble whose
 * text has not changed skip the parse.
 */
export const MarkdownContent = memo(({ content, scrollableTables = false }: MarkdownContentProps) => (
  <ReactMarkdown
    remarkPlugins={REMARK_PLUGINS}
    components={scrollableTables ? SCROLLABLE_TABLE_COMPONENTS : undefined}
  >
    {content}
  </ReactMarkdown>
));

MarkdownContent.displayName = "MarkdownContent";
