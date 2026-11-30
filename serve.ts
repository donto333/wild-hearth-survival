import { fileURLToPath } from 'node:url';
import { createGameServer } from './game-server.mjs';

export { createGameServer };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const port = args.length ? Number(args[1]) : 8080;
  if ((args.length && (args.length !== 2 || args[0] !== '--port')) ||
      !Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Usage: node serve.ts [--port N]');
    process.exitCode = 1;
  } else {
    const server = createGameServer();
    server.on('error', error => { console.error(error.message); process.exitCode = 1; });
    server.listen(port, () => console.log(`Wild Hearth is available at http://localhost:${port}`));
  }
}
