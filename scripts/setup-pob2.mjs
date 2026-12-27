// Download a pinned, separate headless runtime; never update it implicitly at app startup.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const revision='fe64d19f40608af7595d4a737441c7651aa33e2f';
const repository='PathOfBuildingCommunity/PathOfBuilding-PoE2';
const destination=path.resolve(process.argv[2]??'.privacy-work/pob2-engine');
if(process.platform!=='win32'||process.arch!=='x64')throw Error('This prototype runtime requires Windows x64.');
const response=await fetch(`https://api.github.com/repos/${repository}/git/trees/${revision}?recursive=1`);
if(!response.ok)throw Error(`GitHub manifest: ${response.status}`);
const tree=await response.json();if(tree.truncated||!Array.isArray(tree.tree))throw Error('Incomplete source manifest');
const dlls=new Set(['lua51.dll','lzip.dll','lua-utf8.dll','zlib1.dll','z.dll','socket.dll','msvcr100.dll']);
const files=tree.tree.filter(file=>file.type==='blob'&&(file.path==='LICENSE.md'||file.path.startsWith('runtime/lua/')||file.path.startsWith('runtime/')&&dlls.has(file.path.slice(8))||file.path.startsWith('src/')&&/\.(lua|json|xml|txt|bin)$/u.test(file.path)&&(!file.path.startsWith('src/TreeData/')||file.path.startsWith('src/TreeData/1_0/')||file.path.startsWith('src/TreeData/legion/'))));
if(files.length<100)throw Error('Incomplete runtime file list');
const digest=buffer=>createHash('sha1').update(`blob ${buffer.length}\0`).update(buffer).digest('hex');
let index=0,complete=0;
await Promise.all(Array.from({length:8},async()=>{
 while(index<files.length){
  const file=files[index++];
  if(file.path.split('/').some(part=>part==='..'||part===''))throw Error('Invalid source path');
  const target=path.resolve(destination,file.path);
  if(!target.startsWith(destination+path.sep))throw Error('Invalid target path');
  let existing;try{existing=await fs.readFile(target);}catch{}
  if(!existing||digest(existing)!==file.sha){
   const download=await fetch(`https://raw.githubusercontent.com/${repository}/${revision}/${file.path}`);
   if(!download.ok)throw Error(`Download ${file.path}: ${download.status}`);
   const buffer=Buffer.from(await download.arrayBuffer());if(digest(buffer)!==file.sha)throw Error(`Integrity mismatch: ${file.path}`);
   await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,buffer);
  }
  if(++complete%100===0)process.stdout.write(`${complete}/${files.length}\n`);
 }
}));
await fs.writeFile(path.join(destination,'pob2-engine.json'),JSON.stringify({schema:1,version:'0.27.0',revision,architecture:'x64',source:`https://github.com/${repository}`,files:files.length},null,2));
process.stdout.write(`PoB2 0.27.0 prepared: ${destination}\nLicense: ${path.join(destination,'LICENSE.md')}\n`);
