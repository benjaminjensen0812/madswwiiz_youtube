import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import api from '../api/index.js';
const port=Number(process.env.PORT||5173);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.wav':'audio/wav','.mp4':'video/mp4','.svg':'image/svg+xml','.img':'image/jpeg'};
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://'+req.headers.host);
  if(/^\/(api|graphics-badge)\//.test(url.pathname)){
   const r=await api.fetch(new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:req,duplex:'half'}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return;
  }
  const path=resolve('dist','.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!path.startsWith(resolve('dist')+sep))throw Error();
  const data=await readFile(path);
  res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
