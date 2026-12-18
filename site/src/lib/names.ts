import {
  BASE_DEFAULTS,
  DERIVED_TEMPLATES,
  type BaseToken,
  type DerivedToken,
  type Token,
} from '../data/names';

export const NAMES_KEY = 'names';

export interface NameSettings {
  base: Partial<Record<BaseToken, string>>;
  overrides: Partial<Record<DerivedToken, string>>;
}

const BASE_TOKENS = Object.keys(BASE_DEFAULTS) as BaseToken[];
const DERIVED_TOKENS = Object.keys(DERIVED_TEMPLATES) as DerivedToken[];

function nonBlank(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}

/** Fill `{{X}}` with values; unknown tokens are left as-is. */
export function substitute(text: string, names: Record<string, string>): string {
  return text.replace(/\{\{([A-Z][A-Z0-9_]*)\}\}/g, (m, name: string) =>
    Object.prototype.hasOwnProperty.call(names, name) ? names[name] : m,
  );
}

/** Resolve all tokens: base values (or defaults), then derived (override or template). Does not validate. */
export function resolveNames(settings: NameSettings): Record<Token, string> {
  const out = {} as Record<Token, string>;
  for (const t of BASE_TOKENS) out[t] = nonBlank(settings.base[t]) ?? BASE_DEFAULTS[t];
  for (const t of DERIVED_TOKENS) {
    out[t] = nonBlank(settings.overrides[t]) ?? substitute(DERIVED_TEMPLATES[t], out);
  }
  return out;
}

/**
 * Names for the SwiftShip scope: same base values, but PROJECT is the SwiftShip project code and
 * derived names are built from the templates (FreshMart's derived overrides do not apply).
 */
export function resolveSwiftShipNames(settings: NameSettings): Record<Token, string> {
  const fresh = resolveNames({ base: settings.base, overrides: {} });
  const out = { ...fresh, PROJECT: fresh.SS_PROJECT } as Record<Token, string>;
  for (const t of DERIVED_TOKENS) out[t] = substitute(DERIVED_TEMPLATES[t], out);
  return out;
}

export function findTokens(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)) {
    if (!found.includes(m[1])) found.push(m[1]);
  }
  return found;
}

const PATTERN_RULES: Partial<Record<Token, [RegExp, string]>> = {
  LEARNER: [/^[a-z]{2,4}$/, '2-4 lowercase letters (a-z)'],
  PROJECT: [/^[a-z]{2,6}$/, '2-6 lowercase letters (a-z)'],
  SS_PROJECT: [/^[a-z]{2,6}$/, '2-6 lowercase letters (a-z)'],
  ENV: [/^[a-z]{2,5}$/, '2-5 lowercase letters (a-z)'],
  REGION: [/^[a-z0-9]{3,30}$/, '3-30 lowercase letters and digits'],
  STORAGE: [/^[a-z0-9]{3,24}$/, '3-24 lowercase letters and digits, no hyphens'],
  RG: [/^[A-Za-z0-9_().-]{1,90}$/, '1-90 characters: letters, digits, _ ( ) . -'],
  LAKEHOUSE: [/^[A-Za-z][A-Za-z0-9_]{0,255}$/, 'starts with a letter, then letters, digits or _ (max 256)'],
  WAREHOUSE: [/^[A-Za-z][A-Za-z0-9_]{0,255}$/, 'starts with a letter, then letters, digits or _ (max 256)'],
  EVENTHOUSE: [/^[A-Za-z][A-Za-z0-9_]{0,255}$/, 'starts with a letter, then letters, digits or _ (max 256)'],
  AOAI: [/^(?=.{2,64}$)[a-z0-9]+(-[a-z0-9]+)*$/, '2-64 lowercase letters, digits and hyphens, not starting or ending with a hyphen'],
  REPO: [/^[A-Za-z0-9._-]{1,100}$/, '1-100 characters: letters, digits, . _ -'],
  TEST_USER: [/^[a-z0-9][a-z0-9._-]{0,63}$/, '1-64 lowercase letters, digits, . _ - (the part before the @)'],
  MANAGERS_GROUP: [/^[A-Za-z0-9][A-Za-z0-9_-]{0,255}$/, 'letters, digits, _ and -, starting with a letter or digit'],
  DATA_OWNERS_GROUP: [/^[A-Za-z0-9][A-Za-z0-9_-]{0,255}$/, 'letters, digits, _ and -, starting with a letter or digit'],
  API_APP: [/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/, '1-120 characters: letters, digits, space, . _ -'],
  DEPLOY_ID: [/^[A-Za-z0-9][A-Za-z0-9_-]{2,127}$/, '3-128 letters, digits, _ and -, starting with a letter or digit'],
  RELEASE_ID: [/^[A-Za-z0-9][A-Za-z0-9_-]{2,127}$/, '3-128 letters, digits, _ and -, starting with a letter or digit'],
  DEVOPS_ORG: [/^[A-Za-z0-9]([A-Za-z0-9-]{0,48}[A-Za-z0-9])?$/, '1-50 letters, digits and hyphens, not starting or ending with a hyphen'],
  DEVOPS_PROJECT: [/^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/, '1-64 characters: letters, digits, space, _ -'],
  LOG_WORKSPACE: [/^[A-Za-z0-9]([A-Za-z0-9-]{2,61}[A-Za-z0-9])$/, '4-63 letters, digits and hyphens, starting and ending with a letter or digit'],
};

/** Returns an error message naming the rule, or null if valid. */
export function validateName(token: Token, value: string): string | null {
  if (value.includes('{{')) return `${token} must not contain "{{"`;
  const rule = PATTERN_RULES[token];
  if (rule && !rule[0].test(value)) return `${token} must be ${rule[1]}`;
  if (token === 'RG' && value.endsWith('.')) return 'RG must not end with a period';
  if (token === 'SQL_SERVER') {
    if (value.length < 1 || value.length > 63 || !/^[a-z0-9](-?[a-z0-9])*$/.test(value)) {
      return 'SQL_SERVER must be 1-63 lowercase letters, digits and single hyphens, not starting or ending with a hyphen';
    }
  }
  if (['SQL_DB', 'SQL_DB_TEST', 'SQL_DB_PROD', 'WORKSPACE', 'WORKSPACE_TEST', 'WORKSPACE_PROD'].includes(token)) {
    if (value.trim() === '' || value.length > 128) return `${token} must be 1-128 characters and not blank`;
  }
  return null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Stored settings can be anything (old versions, hand edits): keep only string values that pass validation. */
export function sanitizeSettings(raw: unknown): NameSettings {
  const out: NameSettings = { base: {}, overrides: {} };
  if (!isRecord(raw)) return out;
  const pick = <T extends Token>(src: unknown, tokens: T[], dest: Partial<Record<T, string>>): void => {
    if (!isRecord(src)) return;
    for (const t of tokens) {
      const v = src[t];
      if (typeof v === 'string' && v.trim() !== '' && validateName(t, v.trim()) === null) dest[t] = v;
    }
  };
  pick(raw.base, BASE_TOKENS, out.base);
  pick(raw.overrides, DERIVED_TOKENS, out.overrides);
  return out;
}
