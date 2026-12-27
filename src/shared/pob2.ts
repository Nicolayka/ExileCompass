export type Pob2Status = { state: 'ready' | 'missing' | 'unsupported'; version?: string; revision?: string; architecture?: string; location?: string };
export type Pob2Request = { xml: string; expectedClass?: string; expectedSkill?: string; expectedNodes?: string[] };
export type Pob2Result = { engine: 'pob2'; version: string; revision: string; className: string; treeVersion: string; skill: string; values: Record<string,number> };
export function validPob2Result(raw: unknown): raw is Pob2Result {
 if (!raw || typeof raw !== 'object') return false;
 const value=raw as Pob2Result;
 return value.engine==='pob2' && typeof value.version==='string' && value.version.length<40 && /^[a-f0-9]{40}$/u.test(value.revision)
  && typeof value.className==='string' && value.className.length<80 && typeof value.skill==='string' && value.skill.length<200 && typeof value.treeVersion==='string' && value.treeVersion.length<40
  && Boolean(value.values) && typeof value.values==='object' && !Array.isArray(value.values) && Object.keys(value.values).length>0 && Object.keys(value.values).length<5000
  && Object.entries(value.values).every(([key,number])=>key.length<120 && typeof number==='number' && Number.isFinite(number));
}
