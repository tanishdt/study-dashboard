const ALL_SUBJECTS='@all';
const statuses = ['Not started','In progress','Done'];
const sections = ['workbench','revisions','overview','syllabus','materials','banks'];
const widths={workbench:12,revisions:12,overview:12,syllabus:12,materials:6,banks:6};
const colors = ['#2674d4','#087e5e','#a35403','#8c45b5','#bd3d62'];
const day = (d=new Date()) => [d.getFullYear(),d.getMonth()+1,d.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-');
function afterDays(delta, from=new Date()) { const d=new Date(from); d.setDate(d.getDate()+delta); return day(d); }
const str = (x,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
const isDate = x => /^\d{4}-\d\d-\d\d$/.test(x ?? '') && Number.isFinite(Date.parse(x+'T12:00:00')) && day(new Date(x+'T12:00:00'))===x;
const clamp = (x,lo,hi,def=lo) => Number.isFinite(Number(x))?Math.min(hi,Math.max(lo,Math.round(Number(x)))):def;
const prefs = () => ({label:'Subject',levels:['Chapter','Topic','Subtopic','Learning outcome'],revisionDays:[1,7,30],order:[...sections],hidden:[],widths:{...widths},height:210,showPercent:true,color:'#2674d4'});
const fresh = (name='My study plan') => ({name,nodes:[],banks:[],materials:[],cycles:[],prefs:prefs()});
const id = () => Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), n=>n.toString(16).padStart(8,'0')).join('');
function normalize(raw){
  const output={version:5,active:'',plans:{},notePlans:{}};
  if(raw && typeof raw==='object' && raw.plans && typeof raw.plans==='object') {
    for(const [key,p] of Object.entries(raw.plans)){
      if(!/^[\w-]{1,80}$/.test(key)||!Object.hasOwn(raw.plans,key)||['__proto__','constructor','prototype'].includes(key)||!p||typeof p!=='object') continue;
      const out=fresh(str(p.name)||'My study plan'), q=p.prefs ?? {}, d=out.prefs;
      d.label=str(q.label,24)||d.label;
      if(Array.isArray(q.levels)){ const l=q.levels.slice(0,8).map(x=>str(x,24)).filter(Boolean); if(l.length)d.levels=l; }
      if(Array.isArray(q.revisionDays)){ const a=[...new Set(q.revisionDays.filter(x=>Number.isInteger(x)&&x>0&&x<=3650))].sort((a,b)=>a-b).slice(0,12); if(a.length)d.revisionDays=a; }
      const oldOrder=Array.isArray(q.order)?q.order.filter(s=>sections.includes(s)):[];
      d.order=[...new Set([...(oldOrder.includes('workbench')?[]:['workbench']),...oldOrder,...sections])];
      d.hidden=Array.isArray(q.hidden)?sections.filter(s=>q.hidden.includes(s)):[];
      if(Number(q.columns)===1)d.widths.materials=d.widths.banks=12;
      for(const section of sections){const width=Number(q.widths?.[section]);if([4,6,8,12].includes(width))d.widths[section]=width;}
      d.height=clamp(q.height ?? 210,120,420,210); d.showPercent=q.showPercent!==false;
      if(colors.includes(q.color))d.color=q.color;
      const cycleIds=new Set();
      for(const c of Array.isArray(p.cycles)?p.cycles:[]) {
        if(!c||!str(c.id)||!str(c.name)||!isDate(c.start)||cycleIds.has(c.id))continue;
        cycleIds.add(c.id);
        const offsets=cleanOffsets(c.offsets);
        out.cycles.push({id:c.id,name:str(c.name),start:c.start,offsets:offsets.length?offsets:[...d.revisionDays],scope:str(c.scope),archived:c.archived===true});
      }
      const seen=new Set();
      for(const n of Array.isArray(p.nodes)?p.nodes:[]){
        if(!n||!str(n.title)||!str(n.id)||seen.has(n.id))continue;
        seen.add(n.id);
        const rounds=new Set(), reviews=new Set();
        out.nodes.push({id:n.id,parent:typeof n.parent==='string'&&n.parent!==n.id?n.parent:'',title:str(n.title),status:statuses.includes(n.status)?n.status:statuses[0],
        revisionOffset:clamp(n.revisionOffset??0,-1000000,1000000,0), reviews:(Array.isArray(n.reviews)?n.reviews:[]).filter(r=>r&&str(r.id)&&!reviews.has(r.id)&&reviews.add(r.id)&&isDate(r.done)).map(r=>({id:r.id,done:r.done})),
        rounds:(Array.isArray(n.rounds)?n.rounds:[]).filter(r=>r&&str(r.id)&&!rounds.has(r.id)&&rounds.add(r.id)&&isDate(r.due)).map(r=>({id:r.id,due:r.due,done:isDate(r.done)?r.done:'',cycle:cycleIds.has(r.cycle)?r.cycle:'',number:clamp(r.number ?? 0,0,999)}))});
      }
      const nodes=new Map(out.nodes.map(n=>[n.id,n]));
      for(const n of out.nodes){
        const visited=new Set([n.id]); let at=n.parent;
        while(at){ if(!nodes.has(at)||visited.has(at)){n.parent='';break;} visited.add(at); at=nodes.get(at).parent; }
      }
      const ids=new Set();
      out.banks=(Array.isArray(p.banks)?p.banks:[]).filter(b=>b&&str(b.id)&&str(b.name)&&!ids.has(b.id)&&ids.add(b.id)).map(b=>{
        const total=b.total==null?null:clamp(b.total,1,100000,1);
        return {id:b.id,topic:subjectId(b.topic,nodes),name:str(b.name),total,done:clamp(b.done,0,total),notes:str(b.notes,500),checks:cleanChecks(b.checks,b.topic===ALL_SUBJECTS?'':subjectId(b.topic,nodes))};
      });
      const materialIds=new Set();
      out.materials=(Array.isArray(p.materials)?p.materials:[]).filter(m=>m&&str(m.id)&&str(m.name)&&!materialIds.has(m.id)&&materialIds.add(m.id)).map(m=>({id:m.id,name:str(m.name),topic:subjectId(m.topic,nodes),total:m.total==null?null:clamp(m.total,1,100000,1),notes:str(m.notes,500),checks:cleanChecks(m.checks,m.topic===ALL_SUBJECTS?'':subjectId(m.topic,nodes))}));
      output.plans[key]=out;
    }
  }
  if(!Object.keys(output.plans).length)output.plans.default=fresh();
  output.active=typeof raw?.active==='string'&&Object.hasOwn(output.plans,raw.active)?raw.active:Object.keys(output.plans)[0];
  output.notePlans=Object.fromEntries(Object.entries(raw?.notePlans??{}).filter(([path,k])=>path&&typeof k==='string'&&Object.hasOwn(output.plans,k)));
  return output;
}
function subjectId(id,nodes){
  if(id===ALL_SUBJECTS)return ALL_SUBJECTS;
  let n=nodes.get(id);while(n?.parent)n=nodes.get(n.parent);return n?.id??'';
}
const validStage=/^(?:baseline|(?:one|[\w-]{1,100}):[0-9]+)$/;
function checkKey(subject,stage){return encodeURIComponent(subject)+'|'+stage;}
function matchesSubject(resource,subject){return !!subject&&(resource.topic===subject||resource.topic===ALL_SUBJECTS);}
function cleanChecks(value,legacySubject){
 const result=[];
 for(const [key,date] of Object.entries(value&&typeof value==='object'?value:{})){
  if(!isDate(date))continue;
  const separator=key.indexOf('|'), stage=separator<0?key:key.slice(separator+1);
  if(!validStage.test(stage))continue;
  if(separator<0)result.push([legacySubject?checkKey(legacySubject,stage):key,date]);
  else if(separator>0&&/^[A-Za-z0-9%_.~!*'()-]+$/.test(key.slice(0,separator)))result.push([key,date]);
 }
 return Object.fromEntries(result);
}
function stages(plan,subject){
  const ids=subtree(plan,subject), groups=new Map(), cycles=new Map(plan.cycles.map(c=>[c.id,c]));
  for(const r of dueRounds(plan)) {
    if(!ids.has(r.node.id)||cycles.get(r.cycle)?.archived)continue;
    const num=r.number||r.node.rounds.filter(x=>x.cycle===r.cycle).findIndex(x=>x.id===r.id)+1;
    const key=(r.cycle||'one')+':'+num;
    if(!groups.has(key))groups.set(key,{key,name:(cycles.get(r.cycle)?.name??'One-off')+' · Round '+num,rows:[]});
    groups.get(key).rows.push(r);
  }
  const list=[...groups.values()];
  return {active:(list.find(stage=>stage.rows.some(r=>!r.done))??list.at(-1))?.key??'baseline',list};
}
function children(plan,node){return plan.nodes.filter(n=>n.parent===node);}
function subtree(plan,node){const list=new Set([node]);let changed=true;while(changed){changed=false; for(const n of plan.nodes)if(n.parent&&list.has(n.parent)&&!list.has(n.id)){list.add(n.id);changed=true;}}return list;}
function tally(plan,list=plan.nodes){
  const parents=new Set(plan.nodes.map(n=>n.parent).filter(Boolean));
  const leaves=list.filter(n=>!parents.has(n.id));
  const results=statuses.map(status=>leaves.filter(n=>n.status===status).length);
  return {total:leaves.length,results,percent:leaves.length?Math.round(results[2]*100/leaves.length):0};
}
function dueRounds(plan){return plan.nodes.flatMap(n=>n.rounds.map(r=>({...r,node:n}))).sort((a,b)=>a.due.localeCompare(b.due));}
function cleanOffsets(values){
  return Array.isArray(values)?[...new Set(values.filter(n=>Number.isInteger(n)&&n>=0&&n<=3650))].sort((a,b)=>a-b).slice(0,12):[];
}
function addRounds(node,intervals,now=new Date(),cycle=''){
  if(node.rounds.some(r=>(r.cycle||'')===cycle))return false;
  node.rounds.push(...cleanOffsets(intervals).map((delta,i)=>({id:id(),due:afterDays(delta,now),done:'',cycle,number:i+1})));
  return true;
}
function leavesIn(plan,scope=''){
  const ids=scope?subtree(plan,scope):null;
  const parents=new Set(plan.nodes.map(n=>n.parent).filter(Boolean));
  return plan.nodes.filter(n=>!parents.has(n.id)&&(!ids||ids.has(n.id)));
}
function createCycle(plan,{name,start,offsets,scope='',nodes=null}){
  const appliedOffsets=cleanOffsets(offsets);
  const targets=nodes?plan.nodes.filter(n=>nodes.includes(n.id)):leavesIn(plan,scope);
  if(!str(name)||!isDate(start)||!appliedOffsets.length||!targets.length)return null;
  const cycle={id:id(),name:str(name),start,offsets:appliedOffsets,scope,archived:false};
  plan.cycles.push(cycle);
  for(const n of targets)addRounds(n,appliedOffsets,new Date(start+'T12:00:00'),cycle.id);
  return cycle;
}
function attachSubject(plan,cycleId,subjectId){
  const cycle=plan.cycles.find(c=>c.id===cycleId);
  const subject=plan.nodes.find(n=>n.id===subjectId&&!n.parent);
  if(!cycle||!subject)return 0;
  let added=0;
  for(const n of leavesIn(plan,subject.id)){
    if(addRounds(n,cycle.offsets,new Date(cycle.start+'T12:00:00'),cycle.id))added++;
  }
  return added;
}
function cycleStats(rows,today=day()){
  const pending=rows.filter(r=>!r.done);
  return {all:rows.length,complete:rows.length-pending.length,
    overdue:pending.filter(r=>r.due<today).length,dueToday:pending.filter(r=>r.due===today).length,
    next:pending.map(r=>r.due).sort()[0]??'',topics:new Set(rows.map(r=>r.node.id)).size,
    completeTopics:new Set(rows.filter(r=>r.done&&!pending.some(p=>p.node.id===r.node.id)).map(r=>r.node.id)).size};
}
function bankTotals(plan){return plan.banks.reduce((r,b)=>({done:r.done+b.done,total:r.total+b.total}),{done:0,total:0});}
// The glance view counts completed reviews, not scheduled dates or syllabus status.
function reviewCount(node){return (node.rounds??[]).filter(r=>r.done).length+(node.reviews??[]).length;}
function currentRevision(node){return Math.max(1,reviewCount(node)+1+(node.revisionOffset??0));}
function setRevision(node,number){if(!Number.isInteger(number)||number<1||number>9999)return false;node.revisionOffset=number-1-reviewCount(node);return true;}
function nextReview(plan,node){
 const archived=new Set(plan.cycles.filter(c=>c.archived).map(c=>c.id));
 return (node.rounds??[]).filter(r=>!r.done&&!archived.has(r.cycle)).sort((a,b)=>a.due.localeCompare(b.due)||(a.number??0)-(b.number??0))[0];
}
function completeReview(plan,node,today=day()){
 if(!isDate(today))return null;
 const pending=nextReview(plan,node);
 if(pending){pending.done=today;return {kind:'round',id:pending.id};}
 node.reviews??=[];const record={id:id(),done:today};node.reviews.push(record);return {kind:'review',id:record.id};
}
function undoReview(node,record){
 if(!record)return false;
 if(record.kind==='round'){const r=node.rounds.find(r=>r.id===record.id&&r.done);if(!r)return false;r.done='';return true;}
 if(record.kind==='review'){const before=node.reviews?.length??0;node.reviews=(node.reviews??[]).filter(r=>r.id!==record.id);return node.reviews.length!==before;}
 return false;
}
function revisionRange(plan,node){
 const leaves=leavesIn(plan,node.id), values=leaves.map(currentRevision);
 return {min:Math.min(...values),max:Math.max(...values),count:values.length};
}
module.exports={reviewCount,currentRevision,setRevision,nextReview,completeReview,undoReview,revisionRange,ALL_SUBJECTS,checkKey,matchesSubject,attachSubject,stages,subjectId,statuses,sections,colors,day,afterDays,str,isDate,clamp,prefs,fresh,id,normalize,children,subtree,tally,dueRounds,addRounds,cleanOffsets,leavesIn,createCycle,cycleStats,bankTotals};
