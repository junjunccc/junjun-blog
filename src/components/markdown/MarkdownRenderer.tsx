import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import { common as commonHighlightLanguages } from "lowlight";
import glsl from "highlight.js/lib/languages/glsl";
import cmake from "highlight.js/lib/languages/cmake";
import x86asm from "highlight.js/lib/languages/x86asm";
import armasm from "highlight.js/lib/languages/armasm";
import latex from "highlight.js/lib/languages/latex";
import powershell from "highlight.js/lib/languages/powershell";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import { useBlog } from "../../context/BlogContext";

const HIGHLIGHT_LANGUAGES = {
  ...commonHighlightLanguages,
  glsl,
  hlsl: glsl,
  cmake,
  x86asm,
  asm: x86asm,
  armasm,
  latex,
  tex: latex,
  powershell,
  dockerfile,
};

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

function extractTextFromNode(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromNode(node.props.children);
  }
  return "";
}

function extractLanguageLabel(children: React.ReactNode): string {
  if (React.isValidElement<{ className?: string }>(children)) {
    const cls = children.props.className || "";
    const match = cls.match(/language-([a-zA-Z0-9_+-]+)/);
    if (match) return match[1].toUpperCase();
  }
  return "CODE";
}

const CodeBlockWithCopy: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => {
  const [copied, setCopied] = useState(false);
  const lang = extractLanguageLabel(children);

  const handleCopy = async () => {
    const raw = extractTextFromNode(children).replace(/\n$/, "");
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback textarea copy
      const ta = document.createElement("textarea");
      ta.value = raw;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="zato-code-block">
      <div className="zato-code-header">
        <span>// {lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className={`font-zato-mono cursor-pointer border px-2 py-0.5 text-[11px] tracking-[0.08em] ${
            copied
              ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
              : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink)] hover:border-[var(--z-ink-strong)] hover:bg-[var(--z-ink-strong)] hover:text-[var(--z-ink-on-strong)]"
          }`}
        >
          {copied ? "COPIED" : "COPY"}
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = "",
}) => {
  const { resolveAssetUrl } = useBlog();

  const components: Components = useMemo(
    () => ({
      pre: ({ children }) => <CodeBlockWithCopy>{children}</CodeBlockWithCopy>,
      a: ({ href, children, ...rest }) => {
        const isExternal = href && /^https?:\/\//i.test(href);
        return (
          <a
            href={href}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noreferrer noopener" : undefined}
            {...rest}
          >
            {children}
          </a>
        );
      },
      img: ({ src, alt, ...rest }) => {
        const resolved = src ? resolveAssetUrl(src) : "";
        return (
          <figure className="my-6">
            <img src={resolved} alt={alt || ""} loading="lazy" {...rest} />
            {alt && (
              <figcaption className="font-zato-mono mt-1.5 text-xs text-[var(--z-ink-muted)]">
                FIG // {alt}
              </figcaption>
            )}
          </figure>
        );
      },
    }),
    [resolveAssetUrl]
  );

  const rehypePlugins = useMemo(
    () => [
      rehypeSlug,
      rehypeKatex,
      [
        rehypeHighlight,
        {
          languages: HIGHLIGHT_LANGUAGES,
          detect: true,
          ignoreMissing: true,
        },
      ] as [typeof rehypeHighlight, Record<string, unknown>],
    ],
    []
  );

  return (
    <div className={`zato-prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
