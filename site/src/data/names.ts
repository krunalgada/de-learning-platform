// Erasable TypeScript only (no enum/namespace/parameter properties): imported by plain Node scripts.
export type BaseToken = 'LEARNER' | 'PROJECT' | 'SS_PROJECT' | 'ENV' | 'REGION';
export type DerivedToken =
  | 'RG'
  | 'SQL_SERVER'
  | 'SQL_DB'
  | 'STORAGE'
  | 'WORKSPACE'
  | 'LAKEHOUSE'
  | 'WAREHOUSE'
  | 'EVENTHOUSE'
  | 'AOAI'
  | 'REPO';
export type Token = BaseToken | DerivedToken;

export const BASE_DEFAULTS: Record<BaseToken, string> = {
  LEARNER: 'ab',
  PROJECT: 'fm',
  SS_PROJECT: 'ss',
  ENV: 'dev',
  REGION: 'uksouth',
};

export const DERIVED_TEMPLATES: Record<DerivedToken, string> = {
  RG: 'rg-{{PROJECT}}-{{ENV}}',
  SQL_SERVER: 'sql-{{PROJECT}}-{{LEARNER}}-{{ENV}}',
  SQL_DB: 'sqldb-{{PROJECT}}-{{ENV}}',
  STORAGE: 'st{{PROJECT}}{{LEARNER}}{{ENV}}',
  WORKSPACE: 'ws-{{PROJECT}}-{{ENV}}',
  LAKEHOUSE: 'lh_{{PROJECT}}',
  WAREHOUSE: 'wh_{{PROJECT}}',
  EVENTHOUSE: 'eh_{{PROJECT}}',
  AOAI: 'oai-{{PROJECT}}-{{LEARNER}}-{{ENV}}',
  REPO: '{{PROJECT}}-data-platform',
};

export const TOKEN_LABELS: Record<Token, { label: string; help: string }> = {
  LEARNER: { label: 'Learner initials', help: '2-4 lowercase letters that make your names unique.' },
  PROJECT: { label: 'FreshMart project code', help: '2-6 lowercase letters, e.g. fm for FreshMart.' },
  SS_PROJECT: { label: 'SwiftShip project code', help: '2-6 lowercase letters, e.g. ss for SwiftShip. Used in the Your turn stage.' },
  ENV: { label: 'Environment', help: '2-5 lowercase letters, e.g. dev or test.' },
  REGION: { label: 'Azure region', help: 'Lowercase letters and digits, e.g. uksouth.' },
  RG: { label: 'Resource group', help: 'Container for your Azure resources (up to 90 characters).' },
  SQL_SERVER: { label: 'SQL server', help: 'Globally unique; lowercase letters, digits and single hyphens.' },
  SQL_DB: { label: 'SQL database', help: 'Database on the SQL server (1-128 characters).' },
  STORAGE: { label: 'Storage account', help: 'Globally unique; 3-24 lowercase letters and digits, no hyphens.' },
  WORKSPACE: { label: 'Fabric workspace', help: 'Workspace name (1-128 characters).' },
  LAKEHOUSE: { label: 'Lakehouse', help: 'Starts with a letter; letters, digits and underscores only.' },
  WAREHOUSE: { label: 'Warehouse', help: 'Starts with a letter; letters, digits and underscores only.' },
  EVENTHOUSE: { label: 'Eventhouse', help: 'Starts with a letter; letters, digits and underscores only.' },
  AOAI: { label: 'Azure OpenAI resource', help: 'Globally unique; 2-64 lowercase letters, digits and hyphens.' },
  REPO: { label: 'Git repository', help: 'Repository name: letters, digits, dot, underscore, hyphen.' },
};

export const ALL_TOKENS: Token[] = [
  'LEARNER', 'PROJECT', 'SS_PROJECT', 'ENV', 'REGION',
  'RG', 'SQL_SERVER', 'SQL_DB', 'STORAGE', 'WORKSPACE', 'LAKEHOUSE', 'WAREHOUSE', 'EVENTHOUSE', 'AOAI', 'REPO',
];
