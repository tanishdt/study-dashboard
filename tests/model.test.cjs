const test=require('node:test'),assert=require('node:assert/strict'),m=require('../src/model.cjs');
const n=(id,parent='',status='Not started')=>({id,parent,title:id,status,rounds:[]});
const syllabus=()=>({...m.fresh('General studies'),nodes:[n('Subject'),n('Topic A','Subject','Done'),n('Topic B','Subject'),n('Other','Subject'),n('Subtopic','Other','In progress')]});
test('first settings are revision-first, new project data isolated',()=>{assert.equal(m.prefs().order[0],'workbench');const a=m.normalize(null),b=m.normalize(null);a.plans.default.nodes.push(n('A'));assert.equal(b.plans.default.nodes.length,0);});
test('plan preferences and completion survive serialization',()=>{const a=m.normalize(null);a.plans.default=syllabus();a.plans.default.prefs.hidden=['overview'];a.plans.default.prefs.levels=['Reading','LOS'];const b=m.normalize(JSON.parse(JSON.stringify(a)));assert.deepEqual(b.plans.default.prefs.levels,['Reading','LOS']);assert.deepEqual(b.plans.default.prefs.hidden,['overview']);assert.equal(b.plans.default.nodes.find(x=>x.id==='Topic A').status,'Done');});
test('leaf progress avoids double-counting subject and branch containers',()=>{const p=syllabus();assert.deepEqual(m.tally(p),{total:3,results:[1,1,1],percent:33});assert.deepEqual([...m.subtree(p,'Other')],['Other','Subtopic']);});
test('concurrent named cycles and one-offs are independent',()=>{const p=syllabus();
const c=m.createCycle(p,{name:'First pass',start:'2026-12-29',offsets:[0,7,30],scope:'Subject'});
const d=m.createCycle(p,{name:'Sprint',start:'2026-12-30',offsets:[1],scope:'Topic A'});
assert.equal(m.dueRounds(p).filter(r=>r.cycle===c.id).length,9);assert.equal(m.dueRounds(p).filter(r=>r.cycle===d.id).length,1);
const a=p.nodes.find(r=>r.id==='Topic A');const single=m.addRounds(a,[1],new Date(2026,11,29));assert(single);assert(!m.addRounds(a,[1]));
assert.deepEqual(m.dueRounds(p).filter(r=>r.cycle===c.id&&r.node.id==='Topic A').map(r=>r.due),['2026-12-29','2027-01-05','2027-01-28']);
a.rounds.find(r=>r.cycle===c.id).done='2026-12-29';
const s=m.cycleStats(m.dueRounds(p).filter(r=>r.cycle===c.id),'2026-12-31');
assert.deepEqual(s,{all:9,complete:1,overdue:2,dueToday:0,next:'2026-12-29',topics:3,completeTopics:0});
const reloaded=m.normalize({active:'cfa',plans:{cfa:p}}).plans.cfa;assert.equal(reloaded.cycles.length,2);assert.equal(m.dueRounds(reloaded).filter(r=>r.done).length,1);});
test('cycle stats track topic completion independently of rounds',()=>{const p=syllabus();const scope=m.createCycle(p,{name:'Revision',start:'2027-01-01',offsets:[0],scope:'Topic A'});p.nodes.find(x=>x.id==='Topic A').rounds[0].done='2027-01-01';assert.equal(m.cycleStats(m.dueRounds(p).filter(r=>r.cycle===scope.id)).completeTopics,1);});
test('handles invalid data without introducing loops, bounds bank counts',()=>{const p=syllabus();p.nodes[0].parent='Subtopic';p.banks=[{id:'1',topic:'invalid',name:'Question set',total:20,done:99}];const q=m.normalize({active:'p',plans:{p}}).plans.p;assert(!q.nodes[0].parent);assert.equal(q.banks[0].topic,'');assert.deepEqual(m.bankTotals(q),{done:20,total:20});assert(!m.isDate('2026-02-29'));});

test('legacy nested links migrate to subjects, preserving bank counts and every revision date',()=>{
 const m=require('../src/model.cjs');
 const p=m.fresh();
 p.nodes=[{id:'root',title:'Quant',parent:'',rounds:[]},{id:'leaf',title:'Probability',parent:'root',rounds:[{id:'old',due:'2026-12-19',number:1,done:'2026-12-20'}]}];
 p.banks=[{id:'b',topic:'leaf',name:'Practice',total:17,done:6}];
 const updated=m.normalize({version:1,plans:{default:p}}).plans.default;
 assert.equal(updated.banks[0].topic,'root');
 assert.equal(updated.banks[0].done,6);
 assert.deepEqual(updated.nodes[1].rounds,[{id:'old',due:'2026-12-19',number:1,done:'2026-12-20',cycle:''}]);
 const res={id:'reading',name:'Book',topic:'root',total:null,checks:{'one:1':'2026-12-20'}};
 updated.materials.push(res);
 updated.nodes[1].rounds.push({id:'next',due:'2026-12-25',number:2,done:'',cycle:''});
 const reload=m.normalize({version:2,plans:{default:updated}}).plans.default;
 assert.equal(m.stages(reload,'root').active,'one:2');
 assert.equal(reload.materials[0].total,null);
 assert.equal(reload.materials[0].checks[m.checkKey('root','one:1')],'2026-12-20');
 assert.equal(reload.materials[0].checks[m.checkKey('root','one:2')],undefined);
});

test('resource completion scopes to subject within a round and shared bank counts once',()=>{
 const m=require('../src/model.cjs'), p=m.fresh();
 p.nodes=[{id:'a',title:'A'},{id:'b',title:'B'}];
 p.banks=[{id:'bank',name:'Bank',topic:'a',total:20,done:5,checks:{baseline:'2026-12-19'}}];
 p.materials=[{id:'book',name:'Book',topic:m.ALL_SUBJECTS,checks:{[m.checkKey('a','cycle:1')]:'2026-12-19',[m.checkKey('b','baseline')]:'2026-12-20'}}];
 const norm=v=>m.normalize({plans:{default:v}}).plans.default;
 const one=norm(p);
 assert.equal(one.banks[0].checks[m.checkKey('a','baseline')],'2026-12-19');
 one.banks[0].topic=m.ALL_SUBJECTS;
 one.nodes.push({id:'c',title:'New'});
 const two=norm(JSON.parse(JSON.stringify(one)));
 assert.deepEqual(m.bankTotals(two),{total:20,done:5});
 assert.equal(two.banks[0].checks[m.checkKey('b','baseline')],undefined);
 assert.equal(two.materials[0].checks[m.checkKey('a','cycle:1')],'2026-12-19');
 assert.equal(two.materials[0].checks[m.checkKey('b','cycle:1')],undefined);
 assert.equal(two.materials[0].checks[m.checkKey('a','cycle:2')],undefined);
 assert.ok(m.matchesSubject(two.materials[0],'c'));
 assert.ok(m.matchesSubject(two.banks[0],'c'));
 two.banks[0].topic='b';
 assert.equal(norm(two).banks[0].checks[m.checkKey('a','baseline')],'2026-12-19');
});

test('note edits replace only a blank dashboard fence, safely relink, and preserve CRLF/body',()=>{
 const n=require('../src/notes.cjs');
 const text='# Keep my title\r\n\r\nNotes\r\n\r\n```study-planner-dashboard\r\n```\r\n\r\nMore notes.';
 const apply=(src,e)=>src.slice(0,e.from)+e.value+src.slice(e.to);
 const first=apply(text,n.nextEdit(text,'abc','CFA'));
 assert.equal(first,'# Keep my title\r\n\r\nNotes\r\n\r\n```study-planner-dashboard\r\nplan: abc\r\nexam: "CFA"\r\n```\r\n\r\nMore notes.');
 assert.equal(n.nextEdit(first,'def','CA'),null);
 assert.equal(n.nextEdit(text,'def','CA',{bound:'abc'}),null);
 assert.match(apply(first,n.nextEdit(first,'def','CA',{relink:true})),/plan: def/);
 assert.equal(n.nextEdit(text+text,'def','CA',{relink:true}),null);
 assert.equal(n.nextEdit('```\nunclosed example\n','def','CA'),null);
 assert.equal(n.fences('````md\n'+n.block('abc','Demo')+'\n````').all.length,0);
 assert.equal(n.nameStem('   ../ \\ Exam: Business?  '),'Exam Business');
});

 test('panel widths, hide and order persist independently by exam',()=>{
 const first=m.fresh('CFA'), second=m.fresh('CA');
 first.prefs.order=['revisions','materials','workbench','banks','syllabus','overview'];
 first.prefs.hidden=['overview'];first.prefs.widths={materials:4,banks:8,revisions:11};
 const restored=m.normalize(JSON.parse(JSON.stringify({plans:{first,second}})));
 assert.deepEqual(restored.plans.first.prefs.order,first.prefs.order);
 assert.equal(restored.plans.first.prefs.widths.materials,4);
 assert.equal(restored.plans.first.prefs.widths.banks,8);
 assert.equal(restored.plans.first.prefs.widths.revisions,12);
 assert.deepEqual(restored.plans.first.prefs.hidden,['overview']);
 assert.equal(restored.plans.second.prefs.widths.materials,6);
 });

test('glance view advances an independent topic, preserves history and recalculates subject ranges',()=>{
 const p=syllabus(), a=p.nodes.find(x=>x.id==='Topic A'), b=p.nodes.find(x=>x.id==='Topic B'), subject=p.nodes[0];
 assert.equal(m.currentRevision(a),1);
 assert.equal(m.currentRevision(b),1);
 const record=m.completeReview(p,a,'2026-12-26');
 assert.equal(m.currentRevision(a),2);assert.equal(m.currentRevision(b),1);
 assert.deepEqual(m.revisionRange(p,subject),{min:1,max:2,count:3});
 assert.equal(m.setRevision(b,3),true);assert.equal(b.rounds.length,0);
 assert.equal(m.currentRevision(b),3);
 const restored=m.normalize({version:5,plans:{default:p}}).plans.default;
 const c=restored.nodes.find(x=>x.id==='Topic A');
 assert.deepEqual(c.reviews,[{id:record.id,done:'2026-12-26'}]);
 assert.equal(m.currentRevision(c),2);assert.equal(m.undoReview(c,record),true);
 assert.equal(m.currentRevision(c),1);
 assert.equal(m.currentRevision(restored.nodes.find(x=>x.id==='Topic B')),3);
});
test('legacy scheduled completions seed current cycles; quick completion uses pending schedule, not archived rounds',()=>{
 const p=m.fresh('CFA'), a=n('Quant');p.nodes=[a];
 const first=m.createCycle(p,{name:'January',start:'2027-01-01',offsets:[0,7],scope:'Quant'});
 const old=m.createCycle(p,{name:'Old',start:'2026-12-01',offsets:[0,7],scope:'Quant'});old.archived=true;
 a.rounds.find(r=>r.cycle===old.id).done='2026-12-01';
 const before=JSON.parse(JSON.stringify(a.rounds));
 assert.equal(m.currentRevision(a),2);
 const record=m.completeReview(p,a,'2026-12-26');
 assert.equal(record.kind,'round');
 assert.equal(a.rounds.find(r=>r.id===record.id).cycle,first.id);
 assert.equal(m.currentRevision(a),3);
 const snapshot=JSON.stringify(a.rounds);
 assert(m.setRevision(a,5));assert.equal(m.currentRevision(a),5);assert.equal(JSON.stringify(a.rounds),snapshot);
 assert(m.undoReview(a,record));assert.deepEqual(a.rounds,before);assert.equal(m.currentRevision(a),4);
});
test('unscheduled manual reviews do not obstruct later scheduled one-offs or create fake dates',()=>{
 const p=m.fresh(), a=n('Ethics');p.nodes=[a];
 m.completeReview(p,a,'2026-12-26');assert.equal(a.rounds.length,0);
 assert(m.addRounds(a,[1,7],new Date(2026,11,26)));
 assert.equal(m.setRevision(a,1),true);assert.equal(a.reviews.length,1);
 assert.equal(m.currentRevision(a),1);m.completeReview(p,a,'2026-12-27');assert.equal(m.currentRevision(a),2);
 assert.equal(m.setRevision(a,0),false);assert.equal(m.setRevision(a,1.5),false);
});
