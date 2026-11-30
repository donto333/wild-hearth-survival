import { createServer } from 'node:http';
import { lstat, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = fileURLToPath(new URL('./game/', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

export function createGameServer() {
  return createServer(async (request, response) => {
    function fail(status) {
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(request.method === 'HEAD' ? undefined : String(status));
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405);
    let path;
    try {
      path = decodeURIComponent((request.url ?? '/').split('?')[0]);
    } catch {
      return fail(400);
    }
    const parts = path === '/' ? ['index.html'] : path.slice(1).split('/');
    if (!path.startsWith('/') || parts.some(part =>
      !/^[\w.-]+$/.test(part) || part === '.' || part === '..' || part.endsWith('.'))) return fail(403);
    try {
      let file = gameRoot;
      for (const [index, part] of parts.entries()) {
        file = join(file, part);
        const entry = await lstat(file);
        if (index === parts.length - 1 ? !entry.isFile() : !entry.isDirectory()) return fail(404);
      }
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': mime[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': body.length,
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      fail(404);
    }
  });
}
