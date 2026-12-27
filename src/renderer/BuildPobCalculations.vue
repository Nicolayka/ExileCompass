<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { BuildProfile } from '../core/features/build-profile';
import { buildPobDocument } from './build-pob-document';
import type { Pob2Result, Pob2Status } from '../shared/pob2';
const props=defineProps<{profile:BuildProfile;t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();
const result=defineModel<Pob2Result|null>('result',{default:null});
const status=ref<Pob2Status>({state:'missing'}), busy=ref(false), error=ref(''), warnings=ref<string[]>([]);
let active=true, generation=0;
onBeforeUnmount(()=>{active=false;generation++;});
watch(()=>JSON.stringify(props.profile),()=>{generation++;result.value=null;warnings.value=[];error.value='';});
onMounted(async()=>{try{const next=await window.marketRitual.pob2Status?.();if(active&&next)status.value=next;}catch{if(active)error.value='pob2.failed';}});
async function connect(){try{const next=await window.marketRitual.pob2Connect?.();if(active&&next){generation++;status.value=next;result.value=null;warnings.value=[];error.value='';}}catch{if(active)error.value='pob2.invalidRuntime';}}
async function calculate(){
 if(busy.value)return;
 const token=++generation;busy.value=true;error.value='';result.value=null;warnings.value=[];
 try{
  const document=buildPobDocument(props.profile);warnings.value=document.warnings;
  if(!window.marketRitual.pob2Calculate)throw Error('pob2.missing');
  const next=await window.marketRitual.pob2Calculate(document.request);
  if(active&&token===generation)result.value=next;
 }catch(cause){if(active&&token===generation){const key=cause instanceof Error?cause.message:'';error.value=key.match(/(?:pob2|build)\.[A-Za-z]+/u)?.[0]??'pob2.failed';}}
 finally{if(active)busy.value=false;}
}
const rows=[['Life','build.stat.life'],['Mana','build.stat.mana'],['EnergyShield','build.stat.es'],['Armour','build.stat.armour'],['Evasion','build.stat.evasion'],['FireResist','build.stat.fire'],['ColdResist','build.stat.cold'],['LightningResist','build.stat.lightning'],['ChaosResist','build.stat.chaos'],['AverageDamage','build.hit'],['Speed','pob2.actions'],['TotalDPS','build.dps']] as const;
const format=(value:number)=>new Intl.NumberFormat(props.language,{maximumFractionDigits:2}).format(value);
</script>
<template>
 <section class="pob-calculations">
  <div class="pob-heading"><div><h3>{{t('pob2.title')}}</h3><p class="muted">{{t('pob2.'+status.state)}}<template v-if="status.version"> · v{{status.version}} · {{status.revision?.slice(0,8)}}</template></p></div><div class="companion-actions"><button type="button" :disabled="busy" @click="connect">{{t('pob2.connect')}}</button><button type="button" class="primary" :disabled="busy||status.state!=='ready'" @click="calculate">{{t(busy?'pob2.calculating':'pob2.calculate')}}</button></div></div>
  <p class="tool-description">{{t('pob2.help')}}</p>
  <p v-for="warning in warnings" :key="warning" class="muted">{{t(warning)}}</p>
  <p v-if="error" class="warn" role="alert">{{t(error)}}</p>
  <template v-if="result"><p class="pob-result-meta">{{t('pob2.result',{skill:result.skill==='Fireball'?t('build.fireball'):result.skill,tree:result.treeVersion})}}</p><p v-if="result.values.CombinedDPS!==undefined" class="pob-dps"><span>{{t('pob2.combinedDps')}}</span><strong>{{format(result.values.CombinedDPS)}}</strong></p><div class="build-stat-grid"><article v-for="[key,label] in rows.filter(([key])=>result!.values[key]!==undefined)" :key="key" class="build-stat"><span>{{t(label)}}</span><strong>{{format(result.values[key]!)}}{{key.endsWith('Resist')?'%':''}}</strong></article></div></template>
 </section>
</template>
<style scoped>
.pob-calculations{padding:16px;border:1px solid var(--control-border);border-radius:8px;background:var(--control-surface)}.pob-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.pob-heading h3{margin:0;color:var(--control-gold)}.pob-heading p{margin:6px 0}.pob-result-meta{border-top:1px solid var(--control-border);padding-top:14px}.primary{border-color:var(--control-gold);background:var(--control-selected)}
.build-stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.build-stat{border:1px solid var(--control-border);padding:10px;min-width:0}.build-stat>span,.build-stat>strong{display:block}.build-stat>strong{font-size:20px;margin-top:6px;color:var(--control-gold)}
.pob-dps{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}.pob-dps strong{font-size:28px;color:var(--control-gold)}
</style>
