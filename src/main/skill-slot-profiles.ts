import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { detectSkillSlots, matchesSkillSlots, occupiedSkillIcons, type SkillIconRect, type SkillPixels } from '../core/features/skill-icon-scan';

type Profile = { width: number; height: number; cropWidth: number; cropHeight: number; slots: SkillIconRect[] };
type Data = { version: 2; profiles: Profile[] };
const validSize = (n: unknown): n is number => Number.isInteger(n) && Number(n) >= 100 && Number(n) <= 16384;
function validGeometry(slots:SkillIconRect[]): boolean {
  const side=slots[0]!.width, pitch=slots[4]!.x-slots[3]!.x;
  if(pitch<side*.95||pitch>side*1.4||slots[0]!.y>=slots[3]!.y)return false;
  return slots.every((r,i)=>Math.abs(r.width-side)<.005&&Math.abs(r.height-slots[0]!.height)<.005&&
    Math.abs(r.x-(slots[3]!.x+(i<3?i+2:i-3)*pitch))<.005&&Math.abs(r.y-slots[i<3?0:3]!.y)<.005);
}
function validProfile(p: Profile): boolean {
  return p && [p.width,p.height,p.cropWidth,p.cropHeight].every(validSize) && Array.isArray(p.slots) && p.slots.length === 8 && p.slots.every(r =>
    r && [r.x,r.y,r.width,r.height].every(n => Number.isFinite(n) && n >= 0 && n <= 1) && r.width > 0 && r.height > 0 && r.x+r.width <= 1 && r.y+r.height <= 1) && validGeometry(p.slots);
}
/** Local geometry only: never store captures, colours, occupied flags or game content. */
export class SkillSlotProfiles {
  constructor(private file: () => string, private onWriteError: () => void = () => {}) {}
  private load(): Data {
    try {
      const file=this.file();
      if(fs.statSync(file).size>200000)return {version:2,profiles:[]};
      const data=JSON.parse(fs.readFileSync(file,'utf8'));
      if(data.version!==2 || !Array.isArray(data.profiles) || data.profiles.length>32 || !data.profiles.every(validProfile)) return {version:2,profiles:[]};
      return data;
    } catch { return {version:2,profiles:[]}; }
  }
  resolve(image: SkillPixels, game: {width:number;height:number}, force=false) {
    if(!validSize(game.width)||!validSize(game.height))throw Error('Invalid game dimensions');
    const data=this.load();
    const exact=data.profiles.find(p=>p.width===game.width&&p.height===game.height&&p.cropWidth===image.width&&p.cropHeight===image.height);
    const candidates=force?[]:[...(exact?[exact]:[]),...data.profiles.filter(p=>p!==exact).reverse()];
    const saved=candidates.find(p=>matchesSkillSlots(image,p.slots));
    const slots=saved?.slots ?? detectSkillSlots(image);
    const calibration=slots.length!==8?'none':saved ? saved===exact?'saved':'scaled' : 'new';
    if(slots.length===8 && calibration!=='saved' && matchesSkillSlots(image,slots)) {
      data.profiles=data.profiles.filter(p=>p.width!==game.width||p.height!==game.height);
      data.profiles.push({...game,cropWidth:image.width,cropHeight:image.height,slots});
      data.profiles=data.profiles.slice(-32);
      const file=this.file(),temp=file+'.'+randomUUID()+'.tmp';
      try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(temp,JSON.stringify(data),{flag:'wx'});fs.renameSync(temp,file);}catch{this.onWriteError();}finally{try{if(fs.existsSync(temp))fs.unlinkSync(temp);}catch{ /* Geometry remains usable in memory. */ }}
    }
    return { icons:occupiedSkillIcons(image,slots), calibration };
  }
}
