// Prepare only browser assets for a manual draft deployment.
import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('.',import.meta.url));
const out=resolve(root,'dist','preview-'+Date.now());
const files=[
  'index.html',...['style.css','main.js','language.js','palette.js','world.js','recognition.js','walk.js','hall.js','veil.js','membrane.js','score.js','face.js','scent.js'].map(file=>'src/'+file),
  'vendor/three/three.core.js','vendor/three/three.module.js','vendor/three/LICENSE','vendor/three/addons/utils/BufferGeometryUtils.js',
  'assets/entrance.jpg','assets/entrance-tall.jpg','assets/sign.svg','assets/face/fictional-faces.png','assets/face/relief.bin','assets/face/sculpture-head-LICENSE.txt',
  'assets/samples/LICENSE-VSCO-2-CE.txt'
];
const meta=JSON.parse(await readFile(resolve(root,'assets/samples/manifest.json'),'utf8'));
const inventory=await readdir(resolve(root,'assets/samples'));
const instruments={};
for(const [key,entries] of Object.entries(meta.instruments)){
  for(const item of entries){
    if(!/^\.\/[a-z0-9-]+\.wav$/.test(item.url))throw new Error('Unexpected audio path');
    if(key==='trombone'||!(item.dynamic==='soft'||['cello-50-strong','horn-53-strong'].includes(item.id)))continue;
    const name=item.url.slice(2),asset='assets/samples/'+name;
    if(!inventory.includes(name)||createHash('sha256').update(await readFile(resolve(root,asset))).digest('hex')!==item.sha256)throw new Error('Sample mismatch '+name);
    files.push(asset);
    const {id,instrument,url,midi,dynamic,loopStartSeconds,loopEndSeconds}=item;
    (instruments[key]??=[]).push({id,instrument,url,midi,dynamic,loopStartSeconds,loopEndSeconds})
  }
}
for(const name of files){
  const dest=resolve(out,name);
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve(root,name),dest)
}
const {library,license,credits,sourceRepository}=meta;
await writeFile(resolve(out,'assets/samples/manifest.json'),JSON.stringify({library,license,credits,sourceRepository,instruments}));
await writeFile(resolve(out,'_headers'),'/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n');
console.log(out);
