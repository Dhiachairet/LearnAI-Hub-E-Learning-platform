'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { CheckIcon, Square2StackIcon } from '@heroicons/react/24/outline';
import { cn } from '../../lib/cn';

// A small Markdown renderer for tutor answers: paragraphs, headings, lists,
// quotes, rules, tables, fenced code, and inline code/bold/italic/links.
// Everything is rendered as React nodes (no HTML injection), and it copes with
// half-finished Markdown while an answer is still streaming in.

type ListItem = { text: string; depth: number; ordered: boolean; marker: string };

type Block =
  | { type: 'p'; text: string }
  | { type: 'h'; level: number; text: string }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'quote'; text: string }
  | { type: 'hr' }
  | { type: 'table'; header: string[]; rows: string[][] };

const FENCE = /^\s*(```|~~~)\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const LIST = /^(\s*)([-*+•]|\d{1,3}[.)])\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

function startsBlock(line: string, next?: string) {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    LIST.test(line) ||
    QUOTE.test(line) ||
    (line.trim().startsWith('|') && next !== undefined && TABLE_DIVIDER.test(next))
  );
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(FENCE);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++; // closing fence (or end of a still-streaming block)
      blocks.push({ type: 'code', lang: fence[2], code: body.join('\n') });
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      blocks.push({ type: 'h', level: heading[1].length, text: heading[2].replace(/\s+#+\s*$/, '') });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (line.trim().startsWith('|') && i + 1 < lines.length && TABLE_DIVIDER.test(lines[i + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(splitRow(lines[i++]));
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) body.push(lines[i++].replace(QUOTE, '$1'));
      blocks.push({ type: 'quote', text: body.join('\n') });
      continue;
    }

    const first = line.match(LIST);
    if (first) {
      const items: ListItem[] = [];
      const baseIndent = first[1].length;
      while (i < lines.length) {
        const current = lines[i];
        const item = current.match(LIST);
        if (item) {
          items.push({
            text: item[3],
            depth: Math.min(3, Math.floor(Math.max(0, item[1].length - baseIndent) / 2)),
            ordered: /\d/.test(item[2]),
            marker: item[2].replace(')', '.'),
          });
          i++;
        } else if (current.trim() && /^\s+/.test(current) && items.length > 0 && !startsBlock(current.trim())) {
          // Indented continuation of the previous item.
          items[items.length - 1].text += `\n${current.trim()}`;
          i++;
        } else if (!current.trim() && i + 1 < lines.length && LIST.test(lines[i + 1])) {
          i++; // blank line between items of a loose list
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', ordered: items[0]?.ordered ?? false, items });
      continue;
    }

    const body: string[] = [];
    while (i < lines.length && lines[i].trim() && !(body.length > 0 && startsBlock(lines[i], lines[i + 1]))) {
      body.push(lines[i++].trim());
    }
    blocks.push({ type: 'p', text: body.join('\n') });
  }

  return blocks;
}

const INLINE =
  /(`+)([^`][\s\S]*?)\1(?!`)|\*\*(?=\S)([\s\S]+?)\*\*|__(?=\S)([\s\S]+?)__|\[([^\]\n]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)|~~(?=\S)([\s\S]+?)~~|\*(?=\S)([^*\n]+?)\*|_(?=\S)([^_\n]+?)_/g;

function safeHref(href: string): string | null {
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) return href;
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  return null;
}

function withBreaks(text: string, key: string): ReactNode[] {
  const parts = text.split('\n');
  return parts.flatMap((part, i) => (i === 0 ? [part] : [<br key={`${key}-br${i}`} />, part]));
}

function renderInline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(INLINE.source, 'g');
  let last = 0;
  let n = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(text))) {
    const start = m.index;
    const end = start + m[0].length;

    // Single * or _ only means emphasis at word boundaries (not snake_case).
    if (m[8] !== undefined || m[9] !== undefined) {
      const inner = (m[8] ?? m[9]) as string;
      const before = text[start - 1] ?? '';
      const after = text[end] ?? '';
      if (/\w/.test(before) || /\w/.test(after) || /\s$/.test(inner)) {
        re.lastIndex = start + 1;
        continue;
      }
    }

    if (start > last) out.push(...withBreaks(text.slice(last, start), `${key}-t${n}`));
    const k = `${key}-${n++}`;

    if (m[1] !== undefined) {
      out.push(
        <code
          key={k}
          className="rounded-md border border-line bg-paper-2/80 px-1.5 py-px font-mono text-[0.84em] text-ink [-webkit-box-decoration-break:clone] [box-decoration-break:clone] [font-variant-ligatures:none]"
        >
          {m[2].trim() || m[2]}
        </code>,
      );
    } else if (m[3] !== undefined || m[4] !== undefined) {
      out.push(
        <strong key={k} className="font-semibold text-ink">
          {renderInline((m[3] ?? m[4]) as string, k)}
        </strong>,
      );
    } else if (m[5] !== undefined) {
      const href = safeHref(m[6]);
      const label = renderInline(m[5], k);
      out.push(
        href ? (
          <a
            key={k}
            href={href}
            target={href.startsWith('/') ? undefined : '_blank'}
            rel={href.startsWith('/') ? undefined : 'noopener noreferrer'}
            className="text-ink underline decoration-line-strong underline-offset-[3px] transition-colors hover:decoration-ink"
          >
            {label}
          </a>
        ) : (
          <Fragment key={k}>{label}</Fragment>
        ),
      );
    } else if (m[7] !== undefined) {
      out.push(
        <s key={k} className="text-muted">
          {renderInline(m[7], k)}
        </s>,
      );
    } else {
      out.push(
        <em key={k} className="italic">
          {renderInline((m[8] ?? m[9]) as string, k)}
        </em>,
      );
    }
    last = end;
  }

  if (last < text.length) out.push(...withBreaks(text.slice(last), `${key}-t${n}`));
  return out;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="on-night overflow-hidden rounded-xl border border-night-line bg-night text-bone">
      <div className="flex items-center justify-between border-b border-night-line py-1 pl-3.5 pr-1.5">
        <span className="eyebrow text-[10px] text-bone-muted">{lang || 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-bone-muted transition-colors hover:bg-night-3 hover:text-bone"
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={1.8} /> : <Square2StackIcon className="h-3.5 w-3.5" strokeWidth={1.6} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="scrollbar-thin overflow-x-auto px-4 py-3 text-[12.5px] leading-[1.65]">
        {/* No ligatures: learners must see `=>` and `!==` as typed, not as glyphs. */}
        <code className="font-mono [font-variant-ligatures:none]">{code}</code>
      </pre>
    </div>
  );
}

/**
 * Renders tutor Markdown. `trailing` (e.g. a streaming caret) is placed at the
 * end of the last line of text.
 */
export function Markdown({ text, trailing, className }: { text: string; trailing?: ReactNode; className?: string }) {
  const blocks = parseBlocks(text);
  const lastIndex = blocks.length - 1;
  const lastBlock = blocks[lastIndex];
  const inlineTrailing = lastBlock && lastBlock.type !== 'code' && lastBlock.type !== 'table' && lastBlock.type !== 'hr';

  const tail = (index: number) => (inlineTrailing && index === lastIndex ? trailing : null);

  return (
    <div className={cn('space-y-3.5 break-words text-[15px] leading-[1.7] text-ink-2', className)}>
      {blocks.map((block, index) => {
        const key = `b${index}`;
        switch (block.type) {
          case 'p':
            return (
              <p key={key}>
                {renderInline(block.text, key)}
                {tail(index)}
              </p>
            );
          case 'h':
            return block.level <= 2 ? (
              <h3 key={key} className="pt-1 font-display text-[23px] leading-[1.1] text-ink">
                {renderInline(block.text, key)}
                {tail(index)}
              </h3>
            ) : (
              <h4 key={key} className="pt-1 text-[15px] font-semibold tracking-tight text-ink">
                {renderInline(block.text, key)}
                {tail(index)}
              </h4>
            );
          case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag key={key} className="space-y-1.5">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`} className="flex gap-3" style={{ paddingLeft: item.depth * 18 }}>
                    {item.ordered ? (
                      <span className="mt-[3px] min-w-[1.25rem] shrink-0 font-mono text-[12px] tabular-nums text-muted">
                        {item.marker}
                      </span>
                    ) : (
                      <span aria-hidden className="mt-[11px] h-[5px] w-[5px] shrink-0 rounded-full bg-ink/45" />
                    )}
                    <span className="min-w-0 flex-1">
                      {renderInline(item.text, `${key}-${j}`)}
                      {j === block.items.length - 1 ? tail(index) : null}
                    </span>
                  </li>
                ))}
              </ListTag>
            );
          }
          case 'code':
            return <CodeBlock key={key} lang={block.lang} code={block.code} />;
          case 'quote':
            return (
              <blockquote key={key} className="border-l-2 border-line-strong pl-4 text-muted">
                {renderInline(block.text, key)}
                {tail(index)}
              </blockquote>
            );
          case 'hr':
            return <hr key={key} className="border-line" />;
          case 'table':
            return (
              <div key={key} className="scrollbar-thin overflow-x-auto rounded-xl border border-line">
                <table className="w-full border-collapse text-left text-[13px] leading-snug">
                  <thead className="bg-paper-2/70">
                    <tr>
                      {block.header.map((cell, c) => (
                        <th key={c} className="px-3 py-2 font-medium text-ink">
                          {renderInline(cell, `${key}-h${c}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r} className="border-t border-line">
                        {row.map((cell, c) => (
                          <td key={c} className="px-3 py-2 align-top">
                            {renderInline(cell, `${key}-${r}-${c}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
      {!inlineTrailing && trailing}
    </div>
  );
}
