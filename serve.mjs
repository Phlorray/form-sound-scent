// Static local preview. No upload, analytics or external service.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root=fileURLToPath(new URL('./',import.meta.url));
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.json':'application/json','.wav':'audio/wav','.bin':'application/octet-stream','.woff2':'font/woff2'};
const port=Number(process.env.PORT||4819),url='http://127.0.0.1:'+port+'/';
function openTab(){ if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref() }
const server=createServer(async(req,res)=>{
 try{
  let path=decodeURIComponent(new URL(req.url,url).pathname);
  if(path==='/')path='/index.html';
  const file=resolve(root,'.'+path);
  if(!file.startsWith(root)||path.split(/[\\/]/).some(x=>x.startsWith('.'))||!types[extname(file)])throw Error();
  const data=await readFile(file);
  res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-cache','Content-Length':data.byteLength});
  res.end(data)
 }catch{res.writeHead(404);res.end('Not found')}
});
server.on('error',async e=>{if(e.code==='EADDRINUSE'&&process.argv.includes('--open')&& (await (await fetch(url)).text()).includes('gallery-nocturne'))openTab();else throw e});
server.listen(port,process.argv.includes('--lan')?'0.0.0.0':'127.0.0.1',()=>{console.log(url);openTab()});
