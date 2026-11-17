import { describe, it, expect } from 'vitest';
import { toHast } from 'mdast-util-to-hast';
import { toHtml } from 'hast-util-to-html';
import remarkMermaid from '../../src/lib/remark-mermaid.mjs';

const render = (node: any) => {
  const tree: any = { type: 'root', children: [node] };
  (remarkMermaid() as any)(tree);
  return toHtml(toHast(tree) as any);
};

describe('remarkMermaid', () => {
  it('turns a mermaid code block into a figure with a code toggle', () => {
    const html = render({ type: 'code', lang: 'mermaid', value: 'erDiagram\n  STORE ||--o{ ORDER : has' });
    expect(html).toContain('class="mermaid-figure"');
    expect(html).toContain('<pre class="mermaid">erDiagram');
    expect(html).toContain('<summary>Show the Mermaid code</summary>');
  });
  it('leaves other code blocks untouched', () => {
    const html = render({ type: 'code', lang: 'sql', value: 'select 1' });
    expect(html).not.toContain('mermaid-figure');
    expect(html).toContain('select 1');
  });
});
