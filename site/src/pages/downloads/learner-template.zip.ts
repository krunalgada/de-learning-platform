import type { APIRoute } from 'astro';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createZip, type ZipEntry } from '../../lib/zip';

// process.cwd() is site/ when the npm scripts run, so the template sits one level up.
const ROOT = resolve(process.cwd(), '..', 'learner-template');

function walk(dir: string, prefix = ''): ZipEntry[] {
  const out: ZipEntry[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name === '__pycache__') continue;
      out.push(...walk(join(dir, e.name), `${prefix}${e.name}/`));
    } else if (e.isFile() && !e.name.endsWith('.pyc')) {
      out.push({ path: `${prefix}${e.name}`, data: readFileSync(join(dir, e.name)) });
    }
  }
  return out;
}

export const GET: APIRoute = () =>
  new Response(createZip(walk(ROOT)), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="learner-template.zip"',
    },
  });
