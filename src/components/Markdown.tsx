// Tiny, safe Markdown renderer for tutor replies: code fences, inline code, bold, italics, lists.
import { Fragment } from "react";

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|(?<![\w])_[^_\s][^_]*_(?![\w]))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-${i++}`;
    if (tok.startsWith("`")) out.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("**")) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    else out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.split(/```/);
  return (
    <div className="prose-tutor">
      {blocks.map((block, bi) => {
        if (bi % 2 === 1) {
          const nl = block.indexOf("\n");
          const code = nl >= 0 && /^[\w+#-]*$/.test(block.slice(0, nl).trim()) ? block.slice(nl + 1) : block;
          return (
            <pre key={bi}>
              <code>{code.replace(/\n$/, "")}</code>
            </pre>
          );
        }
        const lines = block.split("\n");
        const nodes: React.ReactNode[] = [];
        let list: { ordered: boolean; items: string[] } | null = null;
        const flush = (k: string) => {
          if (!list) return;
          const items = list.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>);
          nodes.push(list.ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>);
          list = null;
        };
        lines.forEach((line, li) => {
          const k = `${bi}-${li}`;
          const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
          const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
          if (ul || ol) {
            const ordered = !!ol;
            if (list && list.ordered !== ordered) flush(k + "f");
            if (!list) list = { ordered, items: [] };
            list.items.push((ul ?? ol)![1]);
            return;
          }
          flush(k + "f");
          const h = /^#{1,4}\s+(.*)$/.exec(line);
          if (h) nodes.push(<p key={k}><strong>{inline(h[1], k)}</strong></p>);
          else if (line.trim()) nodes.push(<p key={k}>{inline(line, k)}</p>);
        });
        flush(`${bi}-end`);
        return <Fragment key={bi}>{nodes}</Fragment>;
      })}
    </div>
  );
}
