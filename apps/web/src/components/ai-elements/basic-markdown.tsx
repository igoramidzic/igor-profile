// A small Markdown renderer for answers, used while Streamdown loads and when
// it cannot be loaded at all. The second case is real: Streamdown is fetched on
// demand, and a tab opened before a deploy asks for a file the new deploy no
// longer has. Without this, links (and resume buttons) would show as raw
// `[text](url)`.
//
// It covers what the agent writes: paragraphs, bullet and numbered lists,
// headings, links, bold, and inline code. Everything is rendered as React text,
// never as HTML.
import type { ComponentType, ReactNode } from "react";

type LinkComponent = ComponentType<{ href?: string; children?: ReactNode }>;

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

function inline(text: string, Link: LinkComponent | "a"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    const [, label, href, bold, code] = match;
    if (label !== undefined && href !== undefined) {
      nodes.push(
        <Link href={href} key={index}>
          {inline(label, Link)}
        </Link>
      );
    } else if (bold !== undefined) {
      nodes.push(<strong key={index}>{inline(bold, Link)}</strong>);
    } else if (code !== undefined) {
      nodes.push(<code key={index}>{code}</code>);
    }
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const BULLET = /^\s*[-*]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;
const HEADING = /^#{1,6}\s+/;

export function BasicMarkdown({
  text,
  className,
  link = "a",
}: {
  text: string;
  className?: string;
  link?: LinkComponent | "a";
}) {
  const blocks = text.split(/\n\s*\n/).filter((block) => block.trim());
  return (
    <div className={className}>
      {blocks.map((block, index) => {
        const lines = block.split("\n").filter((line) => line.trim());
        if (lines.every((line) => BULLET.test(line))) {
          return (
            <ul key={index}>
              {lines.map((line, i) => (
                <li key={i}>{inline(line.replace(BULLET, ""), link)}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((line) => NUMBERED.test(line))) {
          return (
            <ol key={index}>
              {lines.map((line, i) => (
                <li key={i}>{inline(line.replace(NUMBERED, ""), link)}</li>
              ))}
            </ol>
          );
        }
        if (lines.length === 1 && HEADING.test(lines[0])) {
          return <h3 key={index}>{inline(lines[0].replace(HEADING, ""), link)}</h3>;
        }
        return (
          <p key={index}>
            {lines.map((line, i) => (
              <span key={i}>
                {i > 0 && <br />}
                {inline(line, link)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
