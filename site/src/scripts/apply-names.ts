import { store } from '../lib/storage';
import { NAMES_KEY, resolveNames, resolveSwiftShipNames, sanitizeSettings, substitute, type NameSettings } from '../lib/names';
import type { Token } from '../data/names';

const TOKEN_RE = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;
const SKIP = 'script, style, textarea, input, select, option, .names-form';
const LINE = '.ec-line';
const TEMPLATE_ATTR = 'data-code-template';
const SWIFTSHIP = '[data-project="swiftship"]';

type Names = Record<Token, string>;

/** Names for an element: SwiftShip values inside the SwiftShip scope, FreshMart values elsewhere. */
function namesFor(el: Element | null, fresh: Names, swift: Names): Names {
  return el?.closest(SWIFTSHIP) ? swift : fresh;
}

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
    if (!text.parentElement || text.parentElement.closest(SKIP) || text.parentElement.closest(LINE)) continue;
    TOKEN_RE.lastIndex = 0;
    if (TOKEN_RE.test(text.data)) found.push(text);
  }
  return found;
}

/**
 * Syntax highlighting can split one token across several text nodes. Match against the line's
 * combined text and replace each covered range (possibly spanning nodes) with one span.
 */
function applyToLine(line: Element, names: Names): void {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!(n.parentElement as Element).closest('.name-token')) nodes.push(n as Text);
  }
  const full = nodes.map((n) => n.data).join('');
  const locate = (offset: number, isEnd: boolean): [Text, number] => {
    let pos = 0;
    for (const n of nodes) {
      const end = pos + n.data.length;
      if (isEnd ? offset <= end : offset < end) return [n, offset - pos];
      pos = end;
    }
    const last = nodes[nodes.length - 1];
    return [last, last.data.length];
  };
  const matches = [...full.matchAll(TOKEN_RE)].filter((m) =>
    Object.prototype.hasOwnProperty.call(names, m[1]),
  );
  // Last to first, so earlier offsets stay valid while the DOM changes.
  for (const m of matches.reverse()) {
    const start = m.index ?? 0;
    const [sNode, sOff] = locate(start, false);
    const [eNode, eOff] = locate(start + m[0].length, true);
    const range = document.createRange();
    range.setStart(sNode, sOff);
    range.setEnd(eNode, eOff);
    range.deleteContents();
    range.insertNode(makeSpan(m[1], names[m[1] as Token]));
  }
}

/**
 * Replace `{{TOKEN}}` in text nodes inside `main` with highlighted spans, refresh spans
 * from an earlier run, and rewrite the copy buttons' `data-code` with substituted text.
 */
export function applyNames(root: ParentNode, freshNames: Names, swiftNames: Names = freshNames): void {
  const main = root.querySelector('main');
  if (!main) return;

  // Re-run: refresh spans made earlier.
  main.querySelectorAll<HTMLElement>('.name-token').forEach((span) => {
    const value = namesFor(span, freshNames, swiftNames)[span.dataset.token as Token];
    if (value !== undefined) span.textContent = value;
  });

  // First run (or new text): turn raw tokens into spans.
  for (const text of textNodesWithTokens(main)) {
    const names = namesFor(text.parentElement, freshNames, swiftNames);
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

  main.querySelectorAll(LINE).forEach((line) => applyToLine(line, namesFor(line, freshNames, swiftNames)));

  // Copy buttons: keep the original (tokenised) code so re-runs substitute from it.
  // Newlines stay encoded exactly as Expressive Code wrote them (substitute only touches tokens).
  main.querySelectorAll<HTMLElement>('.expressive-code button[data-code]').forEach((btn) => {
    const template = btn.getAttribute(TEMPLATE_ATTR) ?? btn.getAttribute('data-code') ?? '';
    btn.setAttribute(TEMPLATE_ATTR, template);
    btn.setAttribute('data-code', substitute(template, namesFor(btn, freshNames, swiftNames)));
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
  const settings = sanitizeSettings(store.get<unknown>(NAMES_KEY, null));
  applyNames(document, resolveNames(settings), resolveSwiftShipNames(settings));
  const main = document.querySelector('main');
  if (main) updateNote(main, hasSavedNames(settings));
}

/** A failure here must never stop the other page scripts. */
function safeRun(): void {
  try {
    run();
  } catch (e) {
    console.error('apply-names failed', e);
  }
}

safeRun();
store.subscribe(NAMES_KEY, safeRun);
