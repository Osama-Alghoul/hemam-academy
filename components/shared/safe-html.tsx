"use client";

import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";

// Matches exactly what RichTextEditor's toolbar can produce (bold/italic/
// underline/strike, lists, font-size via legacy <font size>, font-weight/
// text-decoration via inline style) - nothing else survives, which is what
// keeps this safe against a compromised staff account pasting arbitrary
// HTML into the editor. Rendered content always comes from server data
// (an Announcement's description), never directly from the current user's
// own input, so sanitizing at render time (here) is the real security
// boundary - not whatever the editor does on the way in.
const ALLOWED_TAGS = [
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "ul",
  "ol",
  "li",
  "p",
  "div",
  "br",
  "span",
  "font",
  "h3",
];
const ALLOWED_ATTR = ["style", "size"];

export interface SafeHtmlProps {
  html: string;
  className?: string;
}

/** Renders server-provided rich-text HTML (e.g. an announcement's description) through DOMPurify before injecting it - never use dangerouslySetInnerHTML directly on this kind of content. */
export function SafeHtml({ html, className }: SafeHtmlProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    ref.current.innerHTML = DOMPurify.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
    });
  }, [html]);

  return <div ref={ref} className={className} />;
}
