import { store } from '../lib/storage';
import { NAMES_KEY, resolveNames, substitute, type NameSettings } from '../lib/names';
import type { Token } from '../data/names';

const TOKEN_RE = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;
const SKIP = 'script, style, textarea, input, select, option, .names-form';
const TEMPLATE_ATTR = 'data-code-template';

function makeSpan(token: string, value: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'name-token';
  span.dataset.token = token;
  span.textContent = value;
  return span;
}

function textNodesWithTokens(main: Element): Text[] {
  const found: Text[] = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n as Text;
    if (!text.parentElement || text.parentElement.closest(SKIP)) continue;
    TOKEN_RE.lastIndex = 0;
    if (TOKEN_RE.test(text.data)) found.push(text);
  }
  return found;
}

/**
 * Replace `{{TOKEN}}` in text nodes inside `main` with highlighted spans, refresh spans
 * from an earlier run, and rewrite the copy buttons' `data-code` with substituted text.
 */
export function applyNames(root: ParentNode, names: Record<Token, string>): void {
  const main = root.querySelector('main');
  if (!main) return;

  // Re-run: refresh spans made earlier.
  main.querySelectorAll<HTMLElement>('.name-token').forEach((span) => {
    const value = names[span.dataset.token as Token];
    if (value !== undefined) span.textContent = value;
  });

  // First run (or new text): turn raw tokens into spans.
  for (const text of textNodesWithTokens(main)) {
    const frag = document.createDocumentFragment();
    let last = 0;
    TOKEN_RE.lastIndex = 0;
    for (const m of text.data.matchAll(TOKEN_RE)) {
      const token = m[1];
      const idx = m.index ?? 0;
      frag.append(text.data.slice(last, idx));
      if (Object.prototype.hasOwnProperty.call(names, token)) {
        frag.append(makeSpan(token, names[token as Token]));
      } else {
        frag.append(m[0]);
      }
      last = idx + m[0].length;
    }
    frag.append(text.data.slice(last));
    text.replaceWith(frag);
  }

  // Copy buttons: keep the original (tokenised) code so re-runs substitute from it.
  // Newlines stay encoded exactly as Expressive Code wrote them (substitute only touches tokens).
  main.querySelectorAll<HTMLElement>('.expressive-code button[data-code]').forEach((btn) => {
    const template = btn.getAttribute(TEMPLATE_ATTR) ?? btn.getAttribute('data-code') ?? '';
    btn.setAttribute(TEMPLATE_ATTR, template);
    btn.setAttribute('data-code', substitute(template, names));
  });
}

function hasSavedNames(settings: NameSettings | null): boolean {
  if (!settings) return false;
  const filled = (o: Record<string, string | undefined> | undefined) =>
    Object.values(o ?? {}).some((v) => (v ?? '').trim() !== '');
  return filled(settings.base) || filled(settings.overrides);
}

/** Show the "example names" note once, near the top of `main`, only while nothing is saved. */
function updateNote(main: Element, saved: boolean): void {
  const existing = main.querySelector('.names-note');
  const usesTokens = main.querySelector('.name-token') !== null;
  if (saved || !usesTokens) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const note = document.createElement('p');
  note.className = 'names-note';
  note.append(
    'These are example names. ',
    Object.assign(document.createElement('a'), { href: '/my-names/', textContent: 'Set your own names' }),
    ' and every page will use them.',
  );
  (main.querySelector('.sl-markdown-content') ?? main).prepend(note);
}

function run(): void {
  const settings = store.get<NameSettings | null>(NAMES_KEY, null);
  const names = resolveNames({ base: settings?.base ?? {}, overrides: settings?.overrides ?? {} });
  applyNames(document, names);
  const main = document.querySelector('main');
  if (main) updateNote(main, hasSavedNames(settings));
}

run();
store.subscribe(NAMES_KEY, run);
