// Renders every pre.mermaid on the page as an SVG; re-renders when the theme changes.
async function init() {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('pre.mermaid'));
  if (nodes.length === 0) return;
  for (const n of nodes) n.dataset.source = n.dataset.source ?? n.textContent ?? '';
  const mermaid = (await import('mermaid')).default;
  const isDark = () => document.documentElement.dataset.theme !== 'light';
  const render = async () => {
    for (const n of nodes) {
      n.removeAttribute('data-processed');
      n.textContent = n.dataset.source ?? '';
    }
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: isDark() ? 'dark' : 'default',
    });
    await mermaid.run({ nodes });
  };
  await render();
  new MutationObserver(() => void render()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}
void init();
