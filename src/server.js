import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.env.PORT ?? 4200);
const root = path.resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript' };

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const file = url.pathname === '/' ? 'public/index.html' : url.pathname.slice(1);
    const full = path.resolve(root, file);
    if (!full.startsWith(root) || !fs.existsSync(full)) {
      res.statusCode = 404;
      return res.end('not found');
    }
    res.setHeader('Content-Type', types[path.extname(full)] ?? 'text/plain');
    fs.createReadStream(full).pipe(res);
  })
  .listen(port, () => console.log(`web on http://localhost:${port}`));
