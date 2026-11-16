/** The four life cycles and their phases, shared by the lesson strip and the dashboard. */
export const CYCLES = [
  { key: 'project', label: 'Project', phases: ['initiate', 'requirements', 'design', 'build', 'test', 'deploy', 'handover'] },
  { key: 'sdlc', label: 'Software development', phases: ['plan', 'analyse', 'design', 'implement', 'test', 'release', 'maintain'] },
  { key: 'dataEngineering', label: 'Data engineering', phases: ['source', 'ingest', 'store', 'transform', 'serve'] },
  { key: 'reporting', label: 'Reporting', phases: ['model', 'visualise', 'secure', 'publish', 'monitor'] },
] as const;
