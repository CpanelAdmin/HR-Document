const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.txt':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}
  const relative=pathname==='/'?'index.html':pathname.slice(1);
  if(!['index.html','template-engine.js','template-workflow.js','template-workflow.css'].includes(relative)&&!relative.startsWith('vendor/')&&!relative.startsWith('samples/')){res.writeHead(404);return res.end('Not found');}
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep)||!types[path.extname(file)]){res.writeHead(403);return res.end();}
  fs.stat(file,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':stat.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);});
}).listen(8765,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:8765'));
