import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import handler from './api/game.js';
process.env.DART_LOCAL = '1';
const routes = {'/':'index.html','/style.css':'style.css','/app.js':'app.js','/rules.js':'rules.js'};
createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  if (path === '/api/game') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const response = await handler.fetch(new Request('http://localhost/api/game',{
      method:req.method, body:req.method === 'POST' ? Buffer.concat(chunks) : undefined
    }));
    res.writeHead(response.status,Object.fromEntries(response.headers));
    return res.end(await response.text());
  }
  const file = Object.hasOwn(routes,path) && routes[path];
  if (!file) return res.writeHead(404).end();
  const type = file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});
  res.end(await readFile(new URL('public/'+file,import.meta.url)));
}).listen(Number(process.env.PORT || 3000),'127.0.0.1', () => console.log('Dart Night ready'));

