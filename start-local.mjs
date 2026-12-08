import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
// ESP32 Lab local server. Node.js 22+. MIT.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=dirname(fileURLToPath(import.meta.url));
const portable=existsSync(resolve(directory,'local-release.json'));
const root=resolve(directory,portable?'app':'dist');
const port=Number(process.env.LAB_LOCAL_PORT??4173);
let identityLabel;
try {
  const manifest=JSON.parse(await readFile(resolve(root,'offline-package.json'),'utf8'));
  const identity=JSON.parse(await readFile(resolve(directory,portable?'local-release.json':'package.json'),'utf8'));
  if(manifest.base!=='/' || manifest.version!==identity.version) throw Error('Razlikuju se izdanje ili osnovna putanja.');
  if(portable){
    if(manifest.build!==identity.build) throw Error('Oznaka izgradnje ne pripada paketu.');
  } else {
    const {sourceBuild}=await import('./scripts/offline-plugin.mjs');
    if(manifest.sourceHash!==sourceBuild(directory)) throw Error('Izvori i lokalna izgradnja nisu usklađeni.');
  }
  for(const entry of manifest.files){
    const path=resolve(root,'.'+entry.url);
    if(!path.startsWith(root+sep)) throw Error('Neispravna putanja u manifestu.');
    const bytes=await readFile(path);
    if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256) throw Error('Neispravan sadržaj '+entry.url);
  }
  identityLabel='Labos '+manifest.version+' · izgradnja '+manifest.build+' · '+(portable?'lokalni ZIP':'radna kopija');
} catch(error){
  console.error(error.message+' '+(portable?'Ponovno raspakiraj cijeli paket.':'U mapi projekta uz Node.js 24 pokreni npm ci i npm run build, zatim ponovno otvori pokretač.'));
  process.exit(1);
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.py':'text/plain','.csv':'text/csv; charset=utf-8','.zip':'application/zip'};
const server=createServer(async(req,res)=>{try{
 const actual=server.address().port;if(!['127.0.0.1:'+actual,'localhost:'+actual].includes(req.headers.host)||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return;}
 const url=new URL(req.url,'http://127.0.0.1:'+port),path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
 if(!path.startsWith(root+sep)||(await stat(path)).isDirectory()){res.writeHead(404);res.end();return;}
 const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(404);res.end();}});
server.on('error',e=>{console.error('Ne mogu pokrenuti lokalni Lab: '+e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(identityLabel+'\nESP32 Lab: http://127.0.0.1:'+server.address().port+'/\nOstavi ovaj prozor otvoren. Zaustavljanje: Ctrl+C.'));
