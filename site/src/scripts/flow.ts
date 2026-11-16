/** Wires every <Flow> on the page: one step at a time, never autoplay. */
export function initFlows(): void {
  document.querySelectorAll<HTMLElement>('[data-flow]').forEach(setup);
}

function setup(root: HTMLElement): void {
  if (root.hasAttribute('data-js')) return;
  root.setAttribute('data-js', '');

  const items = [...root.querySelectorAll<HTMLElement>('.flow-narration li')];
  const nodes = [...root.querySelectorAll<SVGGElement>('.flow-node')];
  const token = root.querySelector<SVGGElement>('.flow-token');
  const back = root.querySelector<HTMLButtonElement>('[data-flow-back]');
  const next = root.querySelector<HTMLButtonElement>('[data-flow-next]');
  const replay = root.querySelector<HTMLButtonElement>('[data-flow-replay]');
  const count = root.querySelector<HTMLElement>('[data-flow-count]');
  const live = root.querySelector<HTMLElement>('[data-flow-live]');
  if (!items.length || !token || !back || !next || !replay || !count || !live) return;

  const nodePos = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const r = n.querySelector('rect');
    if (!r) continue;
    const x = Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
    // Rest on the node's top edge so the token never covers the label.
    const y = Number(r.getAttribute('y'));
    nodePos.set(n.dataset.node ?? '', { x, y });
  }

  const place = (id: string | undefined): void => {
    const p = id ? nodePos.get(id) : undefined;
    if (p) token.style.transform = `translate(${p.x}px, ${p.y}px)`;
  };

  let index = 0;
  const last = items.length - 1;

  function render(jump: boolean): void {
    const item = items[index];
    const active = (item.dataset.highlight ?? '').split(' ').filter(Boolean);
    nodes.forEach((n) => n.classList.toggle('is-active', active.includes(n.dataset.node ?? '')));
    items.forEach((li, i) => li.toggleAttribute('data-current', i === index));
    live!.textContent = item.textContent;
    count!.textContent = `Step ${index + 1} of ${items.length}`;
    back!.disabled = index === 0;
    next!.disabled = index === last;

    const from = item.dataset.tokenFrom;
    const to = item.dataset.tokenTo ?? active[0];
    if (jump || !from) {
      token!.classList.add('no-anim');
      place(from ?? to);
      void token!.getBoundingClientRect();
      token!.classList.remove('no-anim');
      if (!jump && !from) place(to);
      return;
    }
    // Start the token at the edge's source without animation, then slide it to the target.
    token!.classList.add('no-anim');
    place(from);
    void token!.getBoundingClientRect();
    token!.classList.remove('no-anim');
    place(to);
  }

  back.addEventListener('click', () => {
    index = Math.max(0, index - 1);
    render(false);
  });
  next.addEventListener('click', () => {
    index = Math.min(last, index + 1);
    render(false);
  });
  replay.addEventListener('click', () => {
    index = 0;
    render(true);
  });
  render(true);
}
