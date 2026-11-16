/** The course's modules (spec section 5.4) plus the language tracks. Short display names. */
export const COURSE_MODULES: Record<string, string> = {
  M00: 'How to use this site',
  M01: 'Laptop and account setup',
  M02: 'Git and GitHub',
  M03: 'Requirements and diagrams',
  M04: 'Azure foundations',
  M05: 'Azure SQL source database',
  M06: 'ADLS Gen2 landing zone',
  M07: 'Fabric lakehouse and pipelines',
  M08: 'Notebooks and Dataflow Gen2',
  M09: 'Warehouse and T-SQL serving',
  M10: 'Semantic model, DAX, Power BI',
  M11: 'Real-time: Eventstream and KQL',
  M12: 'Gen AI in Azure SQL',
  M13: 'Security and governance',
  M14: 'CI/CD and deployment',
  M15: 'Monitoring and optimisation',
  M16: 'AI-assisted development',
  M20: 'Python track',
  M21: 'Spark track',
  M22: 'KQL track',
  M23: 'DAX track',
  M24: 'T-SQL track',
};

/** Display names for modules, including the demo. The module id is shown when a name is missing. */
export const MODULE_NAMES: Record<string, string> = {
  ...COURSE_MODULES,
  M99: 'Lesson components demo',
};

/** Module shown last, under its own heading, because it is not part of the course. */
export const DEMO_MODULE = 'M99';
export const DEMO_HEADING = 'Site demo';
