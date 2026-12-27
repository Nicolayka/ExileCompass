import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { validPob2Result, type Pob2Status, type Pob2Request, type Pob2Result } from '../shared/pob2';
export class Pob2Engine {
 private child: ChildProcessWithoutNullStreams | null = null;
 constructor(private readonly options: { appRoot:string; profileDirectory:string; hostPath:string; nodePath?:string; timeoutMs?:number }) {}
 private root(): string | undefined {
  let saved: unknown;
  try { saved=JSON.parse(fs.readFileSync(path.join(this.options.profileDirectory,'pob2-engine-path.json'),'utf8')).directory; } catch { /* Optional connection. */ }
  return [typeof saved==='string'?saved:'',process.env.EXILE_COMPASS_POB2??'',path.join(this.options.appRoot,'.privacy-work','pob2-engine'),path.join(this.options.appRoot,'pob2-engine')].find(root=>root && fs.existsSync(path.join(root,'pob2-engine.json')));
 }
 status(directory=this.root()): Pob2Status {
  if(!directory)return {state:'missing'};
  try {
   const manifest=JSON.parse(fs.readFileSync(path.join(directory,'pob2-engine.json'),'utf8'));
   if(manifest.schema!==1||typeof manifest.version!=='string'||!/^[a-f0-9]{40}$/u.test(manifest.revision)||!['x64','ia32'].includes(manifest.architecture))return {state:'missing'};
   const info={version:manifest.version,revision:manifest.revision,architecture:manifest.architecture,location:path.resolve(directory)};
   if(process.platform!=='win32'||manifest.architecture!==process.arch)return {state:'unsupported',...info};
   if(!['src/HeadlessWrapper.lua','src/_SimpleGraphic.def.lua','src/Launch.lua','runtime/lua51.dll','LICENSE.md'].every(file=>fs.statSync(path.join(directory,file)).isFile()))return {state:'missing'};
   return {state:'ready',...info};
  }catch{return {state:'missing'};}
 }
 connect(directory:string): Pob2Status {
  const status=this.status(directory);if(status.state!=='ready')throw Error('pob2.invalidRuntime');
  fs.mkdirSync(this.options.profileDirectory,{recursive:true});const file=path.join(this.options.profileDirectory,'pob2-engine-path.json');
  fs.writeFileSync(file+'.tmp',JSON.stringify({directory:path.resolve(directory)}));fs.renameSync(file+'.tmp',file);return status;
 }
 stop(){this.child?.kill();this.child=null;}
 calculate(request:Pob2Request):Promise<Pob2Result>{
  if(!request||typeof request.xml!=='string'||Buffer.byteLength(request.xml)>1024*1024||/<!DOCTYPE|<!ENTITY/iu.test(request.xml)||[request.expectedClass,request.expectedSkill].some(value=>value!==undefined&&(typeof value!=='string'||value.length>200)))return Promise.reject(Error('pob2.invalidRequest'));
  if(request.expectedNodes!==undefined&&(!Array.isArray(request.expectedNodes)||request.expectedNodes.length>1000||request.expectedNodes.some(id=>typeof id!=='string'||!/^\d{1,8}$/u.test(id))))return Promise.reject(Error('pob2.invalidRequest'));
  const status=this.status();if(status.state!=='ready'||!status.location)return Promise.reject(Error(status.state==='unsupported'?'pob2.unsupported':'pob2.missing'));
  if(this.child)return Promise.reject(Error('pob2.busy'));
  return new Promise((resolve,reject)=>{
   const child=spawn(this.options.nodePath??process.execPath,[this.options.hostPath,status.location!],{windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,ELECTRON_RUN_AS_NODE:'1',NODE_PATH:path.join(this.options.appRoot,'node_modules')}});
   this.child=child;let stdout='',stderr='',settled=false;
   const finish=(error?:Error,result?:Pob2Result)=>{if(settled)return;settled=true;clearTimeout(timer);if(this.child===child)this.child=null;if(error){child.kill();reject(error);}else resolve(result!);};
   const timer=setTimeout(()=>finish(Error('pob2.timeout')),this.options.timeoutMs??45000);
   child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
   child.stdout.on('data',chunk=>{stdout+=chunk;if(Buffer.byteLength(stdout)>2*1024*1024)finish(Error('pob2.invalidOutput'));});
   child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-2000);});
   child.on('error',()=>finish(Error('pob2.failed')));
   child.stdin.on('error',()=>finish(Error('pob2.failed')));
   child.on('close',code=>{
    if(code!==0){finish(Error(stderr.includes('Selected skill mismatch')?'pob2.skillMismatch':stderr.includes('Allocated node mismatch')?'pob2.treeMismatch':'pob2.failed'));return;}
    try{
     const lines=stdout.split(/\r?\n/u).filter(line=>line.startsWith('EXILECOMPASS_RESULT:'));
     if(lines.length!==1)throw Error('pob2.invalidOutput');
     const result:unknown=JSON.parse(lines[0]!.slice('EXILECOMPASS_RESULT:'.length));
     if(!validPob2Result(result)||result.revision!==status.revision||(request.expectedSkill&&result.skill!==request.expectedSkill)||(request.expectedClass&&result.className!==request.expectedClass))throw Error('pob2.invalidOutput');
     finish(undefined,result);
    }catch{finish(Error('pob2.invalidOutput'));}
   });
   child.stdin.end(JSON.stringify(request));
  });
 }
}
