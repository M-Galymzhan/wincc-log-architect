import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** Created once during `next build`, when the compiled files are already on disk. */
export const dynamic = 'force-static';

/**
 * Every static file of the build, for the service worker. The browser cannot collect this list
 * itself: a dialog imported from two places is split into two different files.
 */
export async function GET() {
  const root = path.join(process.cwd(), '.next', 'static');
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
  const files = entries
    .filter((entry) => entry.isFile() && !entry.name.endsWith('.map'))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .map((file) => `/_next/static/${file.split(path.sep).map(encodeURIComponent).join('/')}`)
    .sort();
  return Response.json(files);
}
