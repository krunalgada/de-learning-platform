// Turns ```mermaid code blocks into a figure: a pre.mermaid (rendered client-side)
// plus a details toggle holding the source. Uses hName/hProperties so it works in MD and MDX.
function walk(node) {
  if (!node || !Array.isArray(node.children)) return;
  node.children = node.children.map((child) => {
    if (child.type === 'code' && child.lang === 'mermaid') return toFigure(child);
    walk(child);
    return child;
  });
}

function toFigure(code) {
  const source = code.value;
  return {
    type: 'mermaidFigure',
    data: { hName: 'div', hProperties: { className: ['mermaid-figure'] } },
    children: [
      {
        type: 'mermaidPre',
        data: { hName: 'pre', hProperties: { className: ['mermaid'] } },
        children: [{ type: 'text', value: source }],
      },
      {
        type: 'mermaidDetails',
        data: { hName: 'details' },
        children: [
          {
            type: 'mermaidSummary',
            data: { hName: 'summary' },
            children: [{ type: 'text', value: 'Show the Mermaid code' }],
          },
          { ...code, lang: 'text', meta: null },
        ],
      },
    ],
  };
}

export default function remarkMermaid() {
  return (tree) => walk(tree);
}
