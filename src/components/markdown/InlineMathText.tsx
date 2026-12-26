import React, { useMemo } from "react";
import katex from "katex";

interface InlineMathTextProps {
  text: string;
}

interface TextSegment {
  type: "text" | "math";
  value: string;
}

function splitInlineMath(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  // Match $...$ (non-greedy, single line, non-empty, not preceded/followed by another $)
  const regex = /(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$(?!\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: input.slice(lastIndex, match.index) });
    }
    segments.push({ type: "math", value: match[1].trim() });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: "text", value: input.slice(lastIndex) });
  }

  return segments;
}

/**
 * Renders plain UI text (such as TOC headings) that may contain inline LaTeX
 * math like `$S$`, `$1$`, `$n$` using KaTeX without raw `$` markers.
 */
export const InlineMathText: React.FC<InlineMathTextProps> = ({ text }) => {
  const parts = useMemo(() => {
    if (!text.includes("$")) return null;
    return splitInlineMath(text).map((seg, i) => {
      if (seg.type === "text") {
        return { key: i, type: "text" as const, content: seg.value };
      }
      const html = katex.renderToString(seg.value, {
        displayMode: false,
        throwOnError: false,
        strict: "ignore",
      });
      return { key: i, type: "math" as const, content: html };
    });
  }, [text]);

  if (!parts) return <>{text}</>;

  return (
    <>
      {parts.map((part) =>
        part.type === "text" ? (
          <React.Fragment key={part.key}>{part.content}</React.Fragment>
        ) : (
          <span
            key={part.key}
            className="toc-inline-math"
            dangerouslySetInnerHTML={{ __html: part.content }}
          />
        )
      )}
    </>
  );
};
