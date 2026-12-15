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
  | 'REPO'
  | 'TEST_USER'
  | 'MANAGERS_GROUP'
  | 'DATA_OWNERS_GROUP'
  | 'API_APP'
  | 'SQL_DB_TEST'
  | 'SQL_DB_PROD'
  | 'WORKSPACE_TEST'
  | 'WORKSPACE_PROD'
  | 'DEPLOY_ID'
  | 'RELEASE_ID'
  | 'DEVOPS_ORG'
  | 'DEVOPS_PROJECT'
  | 'LOG_WORKSPACE';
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
  TEST_USER: 'manager.{{LEARNER}}',
  MANAGERS_GROUP: 'sg-managers-{{ENV}}',
  DATA_OWNERS_GROUP: 'sg-data-owners-{{ENV}}',
  API_APP: 'api-{{PROJECT}}-{{ENV}}',
  SQL_DB_TEST: 'sqldb-{{PROJECT}}-test',
  SQL_DB_PROD: 'sqldb-{{PROJECT}}-prod',
  WORKSPACE_TEST: 'ws-{{PROJECT}}-test',
  WORKSPACE_PROD: 'ws-{{PROJECT}}-prod',
  DEPLOY_ID: 'id-{{PROJECT}}-deploy-test',
  RELEASE_ID: 'id-{{PROJECT}}-release-prod',
  DEVOPS_ORG: '{{LEARNER}}-learning',
  DEVOPS_PROJECT: '{{PROJECT}}-release',
  LOG_WORKSPACE: 'log-{{PROJECT}}-{{ENV}}',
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
  TEST_USER: { label: 'Test user (a store manager)', help: 'The part before the @: lowercase letters, digits, dot, underscore, hyphen.' },
  MANAGERS_GROUP: { label: 'Security group for managers', help: 'Letters, digits, underscore and hyphen; starts with a letter or digit.' },
  DATA_OWNERS_GROUP: { label: 'Security group for data owners', help: 'Letters, digits, underscore and hyphen; starts with a letter or digit.' },
  API_APP: { label: 'App registration for the data API', help: 'Letters, digits, space, dot, underscore, hyphen (1-120 characters).' },
  SQL_DB_TEST: { label: 'Test SQL database', help: 'Database on the SQL server (1-128 characters).' },
  SQL_DB_PROD: { label: 'Production SQL database', help: 'Database on the SQL server (1-128 characters).' },
  WORKSPACE_TEST: { label: 'Test Fabric workspace', help: 'Workspace name (1-128 characters).' },
  WORKSPACE_PROD: { label: 'Production Fabric workspace', help: 'Workspace name (1-128 characters).' },
  DEPLOY_ID: { label: 'Identity GitHub uses to deploy to test', help: '3-128 letters, digits, underscore and hyphen; starts with a letter or digit.' },
  RELEASE_ID: { label: 'Identity Azure DevOps uses to release to production', help: '3-128 letters, digits, underscore and hyphen; starts with a letter or digit.' },
  DEVOPS_ORG: { label: 'Azure DevOps organization', help: 'Unique across Azure DevOps; letters, digits and hyphens, up to 50 characters.' },
  DEVOPS_PROJECT: { label: 'Azure DevOps project', help: 'Letters, digits, space, hyphen and underscore, up to 64 characters.' },
  LOG_WORKSPACE: { label: 'Log Analytics workspace', help: '4-63 letters, digits and hyphens; starts and ends with a letter or digit.' },
};

export const ALL_TOKENS: Token[] = [
  'LEARNER', 'PROJECT', 'SS_PROJECT', 'ENV', 'REGION',
  'RG', 'SQL_SERVER', 'SQL_DB', 'STORAGE', 'WORKSPACE', 'LAKEHOUSE', 'WAREHOUSE', 'EVENTHOUSE', 'AOAI', 'REPO',
  'TEST_USER', 'MANAGERS_GROUP', 'DATA_OWNERS_GROUP', 'API_APP',
  'SQL_DB_TEST', 'SQL_DB_PROD', 'WORKSPACE_TEST', 'WORKSPACE_PROD', 'DEPLOY_ID', 'RELEASE_ID', 'DEVOPS_ORG', 'DEVOPS_PROJECT',
  'LOG_WORKSPACE',
];
