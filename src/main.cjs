const {Plugin,MarkdownRenderChild,Modal,Notice}=require('obsidian');
const M=require('./model.cjs');
const titles={overview:'Progress',syllabus:'Syllabus',revisions:'Revision cycles',materials:'Reading Material',banks:'Question banks'};
function el(p,t,text,cls){const e=p.ownerDocument.createElement(t);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;p.append(e);return e;}
function btn(p,text,run,cls){const b=el(p,'button',text,cls);b.type='button';b.addEventListener('click',run);return b;}
function field(p,label,value='',type='text'){const w=el(p,'label',undefined,'spl-field');el(w,'span',label);const x=el(w,type==='textarea'?'textarea':'input');if(type!=='textarea')x.type=type;x.value=value;return x;}
function select(p,label,options,value){const w=el(p,'label',undefined,'spl-field');el(w,'span',label);const s=el(w,'select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=el(s,'option',t);o.value=v;}s.value=value;return s;}
function toggle(p,label,value){const w=el(p,'label',undefined,'spl-check');const x=el(w,'input');x.type='checkbox';x.checked=value;el(w,'span',label);return x;}
class Editor extends Modal {
 constructor(app,title,build){super(app);this.title=title;this.build=build;}
 onOpen(){const c=this.contentEl;c.replaceChildren();c.classList.add('spl-editor');el(c,'h2',this.title);const f=el(c,'form');const save=this.build(f,this);const foot=el(f,'div',undefined,'spl-actions');btn(foot,'Cancel',()=>this.close());const b=el(foot,'button','Save','mod-cta');b.type='submit';f.addEventListener('submit',async e=>{e.preventDefault();b.disabled=true;try{if(await save()!==false)this.close();}catch{new Notice('Study Dashboard could not save. Try again.');}finally{b.disabled=false;}});f.querySelector('input,select')?.focus();}
 onClose(){this.contentEl.replaceChildren();}
}
module.exports=class StudyPlanner extends Plugin {
 async onload(){
  this.data=M.normalize(await this.loadData());this.views=new Set();this.writes=Promise.resolve();
  this.registerMarkdownCodeBlockProcessor('study-planner-dashboard',(source,root,ctx)=>{
   const fixed=/^\s*plan:\s*([\w-]{1,80})\s*$/m.exec(source)?.[1];ctx.addChild(new Board(root,this,fixed,ctx.sourcePath));
  });
  this.addCommand({id:'insert-dashboard',name:'Insert Study Dashboard',editorCallback:ed=>{
   const snapshot={from:ed.getCursor?.('from'),to:ed.getCursor?.('to'),selection:ed.getSelection?.()};
   this.setupPlan(async key=>{
    const block='\n```study-planner-dashboard\nplan: '+key+'\n```\n';
    if(snapshot.from&&snapshot.to&&ed.replaceRange){
     if(ed.getRange(snapshot.from,snapshot.to)!==snapshot.selection){new Notice('The selected text changed. Run Insert Study Dashboard again.');return false;}
     ed.replaceRange(block,snapshot.from,snapshot.to);
    }else ed.replaceSelection(block);
   });
  }});
  if(this.app.vault?.on&&this.registerEvent)this.registerEvent(this.app.vault.on('rename',(file,oldPath)=>{
   const affected=e=>e===oldPath||e.startsWith(oldPath+'/');
   const rename=path=>file.path+path.slice(oldPath.length);
   for(const view of this.views)if(view.path&&affected(view.path))view.path=rename(view.path);
   if(Object.keys(this.data.notePlans).some(affected))this.write(d=>{
    for(const [path,key] of Object.entries(d.notePlans))if(affected(path)){
     delete d.notePlans[path];Object.defineProperty(d.notePlans,rename(path),{value:key,enumerable:true,configurable:true,writable:true});
    }
   }).catch(()=>new Notice('Could not move this note’s dashboard link.'));
  }));
  this.addCommand({id:'open-dashboard-note',name:'Open Study Dashboard',callback:async()=>{
   try{
    let file=this.app.vault.getAbstractFileByPath('Study Dashboard.md');
    if(!file)file=await this.app.vault.create('Study Dashboard.md','```study-planner-dashboard\n```\n');
    await this.app.workspace.getLeaf(false).openFile(file);
   }catch{new Notice('Could not open the dashboard note. Use Insert Study Dashboard in a Markdown note.');}
  }});
 }
 setupPlan(attach){
  const entries=Object.entries(this.data.plans);
  new Editor(this.app,'Set up this dashboard',f=>{
   const mode=select(f,'Dashboard setup',[['new','Create a new dashboard'],['link','Link an existing plan']],'new');
   const name=field(f,'Dashboard name','');name.maxLength=100;
   const existing=select(f,'Existing plan',entries.map(([id,p])=>[id,p.name]),entries[0]?.[0]);
   const sync=()=>{name.parentElement.hidden=mode.value!=='new';name.required=mode.value==='new';existing.parentElement.hidden=mode.value!=='link';};
   mode.addEventListener('change',sync);sync();
   return async()=>{
    if(mode.value==='link')return this.data.plans[existing.value]?attach(existing.value):false;
    const title=M.str(name.value);if(!title)return false;
    const key=M.id();
    await this.write(d=>{d.plans[key]=M.fresh(title);});
    return attach(key);
   };
  }).open();
 }
 bindNote(path,key){
  return this.write(d=>{Object.defineProperty(d.notePlans,path,{value:key,enumerable:true,configurable:true,writable:true});});
 }
 write(mutator){
  const job=this.writes.then(async()=>{
   const copy=JSON.parse(JSON.stringify(this.data));mutator(copy);const next=M.normalize(copy);
   await this.saveData(next);this.data=next;for(const view of this.views)view.draw();
  });this.writes=job.catch(()=>{});return job;
 }
}
class Board extends MarkdownRenderChild {
 constructor(root,plugin,fixed,path){super(root);this.root=root;this.plugin=plugin;this.fixed=fixed;this.path=path;this.collapsed=new Set();this.query='';this.status='';this.rev='pending';this.cycle='active';this.bank='all';this.stage=new Map();}
 onload(){this.plugin.views.add(this);this.draw();}
 onunload(){this.plugin.views.delete(this);}
 edit(title,form){new Editor(this.plugin.app,title,form).open();}
 change(fn){const key=this.key;return this.plugin.write(data=>{if(data.plans[key]) fn(data.plans[key],data);});}
 choose(fn){void fn.catch(()=>new Notice('Study Dashboard could not save. Try again.'));}
 draw(){
  const r=this.root;
  const focus=r.ownerDocument.activeElement;
  const fieldKey=r.contains(focus)?focus.dataset.splFocus:null;
  const cursor=fieldKey==='search'?focus.selectionStart:null;
  r.replaceChildren();r.classList.add('spl-root');
  const d=this.plugin.data, bound=this.path&&Object.hasOwn(d.notePlans,this.path)?d.notePlans[this.path]:'';
  this.key=this.fixed||bound||'';
  const p=Object.hasOwn(d.plans,this.key)?d.plans[this.key]:null;this.plan=p;
  if(!p){
   const empty=el(r,'section',undefined,'spl-workbench');el(empty,'h2',this.fixed?'Dashboard plan unavailable':'Set up this dashboard');
   el(empty,'p',this.fixed?'The plan linked in this block is missing. Reinsert a dashboard block to choose another plan.':'Create a separate dashboard for this note, or link an existing plan without losing its data.');
   if(!this.fixed&&this.path)btn(empty,'Set up dashboard',()=>this.plugin.setupPlan(key=>this.plugin.bindNote(this.path,key)),'mod-cta');
   else if(!this.fixed)el(empty,'p','Open a Markdown note and run Insert Study Dashboard to link a plan.','spl-muted');
   return;
  }
  r.style.setProperty('--spl-accent',p.prefs.color);
  const top=el(r,'header',undefined,'spl-head');
  const controls=el(top,'div',undefined,'spl-actions');
  const choices=Object.entries(d.plans).map(([k,v])=>[k,v.name]);
  const chosen=select(controls,'Study plan',choices,this.key);
  chosen.disabled=true;
  btn(controls,'Rename',()=>this.planEditor());
  btn(controls,'Pin to note',()=>{
   const clip=new Modal(this.plugin.app);
   clip.onOpen=()=>{
    el(clip.contentEl,'h2','Pin '+p.name);
    el(clip.contentEl,'p','Paste this whole block into the note for this plan. It will stay on this plan when you switch others.');
    const value=field(clip.contentEl,'Dashboard block','```study-planner-dashboard\nplan: '+this.key+'\n```','textarea');
    value.readOnly=true;value.rows=4;value.focus();value.select();
    btn(clip.contentEl,'Copy plan block',async()=>{
     try{await navigator.clipboard.writeText(value.value);clip.close();new Notice('Plan block copied.');}
     catch{value.focus();value.select();new Notice('Copy the selected block with your usual Copy shortcut.');}
    },'mod-cta');
   };
   clip.open();
  });
  btn(controls,'Customize',()=>this.customize());
  this.workbench(r);
  const grid=el(r,'div',undefined,'spl-grid');grid.dataset.columns=p.prefs.columns;
  for(const sec of [...p.prefs.order.filter(s=>s==='revisions'||s==='overview'),'syllabus','materials','banks']){
   if(p.prefs.hidden.includes(sec))continue;
   const card=el(grid,'section',undefined,'spl-card spl-'+sec);card.setAttribute('aria-label',titles[sec]);
   const head=el(card,'div',undefined,'spl-card-head');el(head,'h3',titles[sec]);
   this[sec](card,head);
  }
  if(grid.childElementCount===0)el(r,'p','All panels are hidden. Open Customize to show them.','spl-muted');
  if(fieldKey){const f=[...r.querySelectorAll('[data-spl-focus]')].find(x=>x.dataset.splFocus===fieldKey);if(f){f.focus({preventScroll:true});if(cursor!==null)f.setSelectionRange(cursor,cursor);}}
 }
 planEditor(){
  this.edit('Rename plan',form=>{
   const name=field(form,'Plan name',this.plan.name);name.required=true;name.maxLength=100;
   return async()=>{if(!M.str(name.value))return false;await this.change(p=>{p.name=M.str(name.value);});};
  });
 }
 customize(){
  const current=this.plan.prefs;
  this.edit('Customize dashboard',f=>{
   const rootLabel=field(f,'Top-level label',current.label);rootLabel.required=true;rootLabel.maxLength=24;
   const levels=field(f,'Nested labels, separated by commas',current.levels.join(', '));
   el(f,'p','Example: Reading, LOS, Concept. These labels change the interface, not your existing topics.','spl-muted');
   const intervals=field(f,'Revision offsets in days, separated by commas',current.revisionDays.join(', '));
   el(f,'p','Offsets count from the day you schedule a topic. Existing revision dates do not change.','spl-muted');
   const cols=select(f,'Desktop columns',[['1','One'],['2','Two']],String(current.columns));
   const height=field(f,'Progress chart height (120–420 px)',String(current.height),'number');height.min=120;height.max=420;
   const percent=toggle(f,'Show percentages on the chart',current.showPercent);
   const color=select(f,'Progress accent',M.colors.map((c,i)=>[c,['Blue','Green','Amber','Purple','Rose'][i]]),current.color);
   const order=[...current.order], hidden=new Set(current.hidden);
   const holder=el(f,'div',undefined,'spl-order');el(f,'p','Use the arrows to reorder Progress and Revision cycles. Syllabus, Reading Material, and Question banks stay in that order. Uncheck a panel to hide it.','spl-muted');
   const drawOrder=()=>{holder.replaceChildren();order.forEach((sec,i)=>{
    const row=el(holder,'div',undefined,'spl-actions');const cb=toggle(row,titles[sec],!hidden.has(sec));cb.addEventListener('change',()=>cb.checked?hidden.delete(sec):hidden.add(sec));
    for(const offset of [-1,1]){const b=btn(row,offset===-1?'↑':'↓',()=>{[order[i],order[i+offset]]=[order[i+offset],order[i]];drawOrder();});b.setAttribute('aria-label','Move '+titles[sec]+(offset===-1?' up':' down'));b.hidden=!['revisions','overview'].includes(sec);b.disabled=i+offset<0||i+offset>=order.length||!['revisions','overview'].includes(order[i+offset]);}
   });};drawOrder();
   return async()=>{
    const nextLevels=levels.value.split(',').map(v=>M.str(v,24)).filter(Boolean);
    const nextDays=intervals.value.split(',').map(v=>Number(v.trim()));
    if(!M.str(rootLabel.value)||!nextLevels.length||nextLevels.length>8||!nextDays.length||nextDays.length>12||nextDays.some(v=>!Number.isInteger(v)||v<1||v>3650)){
     new Notice('Enter a top-level label, up to eight nested labels, and 1–12 revision offsets from 1 to 3,650 days.');return false;
    }
    return this.change(p=>{p.prefs={label:rootLabel.value,levels:nextLevels,revisionDays:nextDays,columns:Number(cols.value),height:Number(height.value),showPercent:percent.checked,color:color.value,order,hidden:[...hidden]};});
   };
  });
 }
 label(depth){return depth===0?this.plan.prefs.label:(this.plan.prefs.levels[depth-1]??this.plan.prefs.levels.at(-1));}
 breadcrumb(n){const list=[n.title];let parent=n.parent;while(parent){const a=this.plan.nodes.find(x=>x.id===parent);if(!a)break;list.unshift(a.title);parent=a.parent;}return list.join(' › ');}
 overview(card){
  const p=this.plan, t=M.tally(p), rev=M.dueRounds(p).filter(r=>!p.cycles.some(c=>c.id===r.cycle&&c.archived)), bank=M.bankTotals(p);
  const cards=el(card,'div',undefined,'spl-tiles');
  for(const [label,value] of [['Syllabus',t.results[2]+' / '+t.total+' complete'],['Revisions',M.cycleStats(rev).overdue+' overdue · '+M.cycleStats(rev).dueToday+' today'],['Practice',bank.done+' / '+bank.total+' questions']]){
   const tile=el(cards,'div');el(tile,'span',label,'spl-muted');el(tile,'strong',value);
  }
  const graph=el(card,'div',undefined,'spl-chart');graph.style.minHeight=p.prefs.height+'px';
  el(graph,'div','Progress by '+p.prefs.label.toLowerCase(),'spl-muted');
  if(!M.children(p,'').length)el(graph,'p','Add a syllabus item to see progress here.','spl-muted');
  for(const n of M.children(p,'')){
   const set=M.subtree(p,n.id), by=M.tally(p,p.nodes.filter(x=>set.has(x.id)));
   const row=el(graph,'div',undefined,'spl-chart-row');
   el(row,'span',n.title);const bar=el(row,'progress');bar.max=100;bar.value=by.percent;bar.setAttribute('aria-label',n.title+' completion:'+by.percent+' percent');
   el(row,'span',p.prefs.showPercent?by.percent+'%':by.results[2]+'/'+by.total,'spl-chart-score');
  }
 }
 syllabus(card,head){
  const filters=el(card,'div',undefined,'spl-actions');
  const search=field(filters,'Find a syllabus item',this.query,'search');search.dataset.splFocus='search';search.addEventListener('input',()=>{this.query=search.value;this.draw();});
  const filter=select(filters,'Status',[['','All statuses'],...M.statuses.map(s=>[s,s])],this.status);
  filter.addEventListener('change',()=>{this.status=filter.value;this.draw();});
  const accepted=new Set();
  const needle=this.query.trim().toLocaleLowerCase();
  if(needle||this.status)for(const n of this.plan.nodes){
   if((needle&&!n.title.toLocaleLowerCase().includes(needle))||(this.status&&this.status!==n.status))continue;
   let a=n;while(a&&!accepted.has(a.id)){accepted.add(a.id);a=this.plan.nodes.find(x=>x.id===a.parent);}
  }
  const list=el(card,'ul',undefined,'spl-branches');
  const draw=(parent,depth,target)=>{
   for(const n of M.children(this.plan,parent)){
    if((needle||this.status)&&!accepted.has(n.id))continue;
    const item=el(target,'li',undefined,'spl-node');const line=el(item,'div',undefined,'spl-node-row');
    const children=M.children(this.plan,n.id);
    if(children.length){
     const expanded=!!(needle||this.status)||!this.collapsed.has(n.id);
     const b=btn(line,expanded?'▾':'▸',()=>{this.collapsed.has(n.id)?this.collapsed.delete(n.id):this.collapsed.add(n.id);this.draw();});
     b.setAttribute('aria-label',(expanded?'Collapse ':'Expand ')+n.title);b.setAttribute('aria-expanded',String(expanded));b.disabled=!!(needle||this.status);
    }
    el(line,'span',n.title,'spl-item-title').title=this.breadcrumb(n);
    el(line,'span',this.label(depth),'spl-type');
    const status=select(line,'Status for '+n.title,M.statuses.map(s=>[s,s]),n.status);
    status.dataset.splFocus='node-'+n.id;
    status.addEventListener('change',()=>this.choose(this.change(p=>{const item=p.nodes.find(x=>x.id===n.id);if(item)item.status=status.value;})));
    const actions=el(item,'div',undefined,'spl-actions spl-node-actions');
    btn(actions,'Add '+this.label(depth+1),()=>this.nodeEditor(n.id,depth+1));
    btn(actions,'Edit',()=>this.nodeEditor(parent,depth,n));
    btn(actions,n.rounds.some(r=>!r.cycle)?'Add one-off revision':'Schedule one-off revisions',()=>this.revisionEditor(n));
    if(children.length&&((needle||this.status)||!this.collapsed.has(n.id))){
     const nest=el(item,'ul',undefined,'spl-branches');draw(n.id,depth+1,nest);
    }
   }
  };
  draw('',0,list);
  if(!list.childElementCount)el(card,'p',needle||this.status?'No matching items.':'No syllabus items yet.','spl-muted');
 }
 nodeEditor(parent,depth,existing){
  const name=this.label(depth);
  this.edit(existing?'Edit '+name:'Add '+name,(f,modal)=>{
   const title=field(f,name,existing?.title??'');title.required=true;title.maxLength=100;
   const s=select(f,'Status',M.statuses.map(x=>[x,x]),existing?.status??M.statuses[0]);
   const exclude=existing?M.subtree(this.plan,existing.id):new Set();
   const move=existing?select(f,'Parent',[['','Top level'],...this.plan.nodes.filter(n=>!exclude.has(n.id)).map(n=>[n.id,this.breadcrumb(n)])],existing.parent):null;
   if(existing)btn(f,'Delete item…',()=>{modal.close();this.confirmDelete(existing);});
   return ()=>{
    if(!M.str(title.value))return false;
    if(existing && M.subtree(this.plan,existing.id).has(move.value)){new Notice('A topic cannot move inside itself.');return false;}
    return this.change(p=>{
     if(existing){const n=p.nodes.find(x=>x.id===existing.id);if(n){n.title=M.str(title.value);n.status=s.value;n.parent=move.value;}}
     else p.nodes.push({id:M.id(),parent,title:M.str(title.value),status:s.value,rounds:[]});
    });
   };
  });
 }
 confirmDelete(node){
  this.edit('Delete '+node.title+'?',f=>{
   el(f,'p','This deletes the item, its nested items, and their revision rounds. Linked question banks stay in the plan, but become unlinked.');
   const okay=toggle(f,'Confirm deletion',false);okay.required=true;
   return ()=>this.change(p=>{const set=M.subtree(p,node.id);p.nodes=p.nodes.filter(n=>!set.has(n.id));});
  });
 }
 revisionEditor(node,round){
  this.edit(round?'Edit revision':node.rounds.some(r=>!r.cycle)?'Add one-off revision':'Schedule one-off revisions',f=>{
   if(!round&&!node.rounds.some(r=>!r.cycle)){
    el(f,'p','Create revision rounds for '+node.title+' at +'+this.plan.prefs.revisionDays.join(', +')+' days from the starting date.');
    const anchor=field(f,'Starting date',M.day(),'date');anchor.required=true;
    return ()=>{if(!M.isDate(anchor.value))return false;return this.change(p=>{const n=p.nodes.find(n=>n.id===node.id);if(n)M.addRounds(n,p.prefs.revisionDays,new Date(anchor.value+'T12:00:00'));});};
   }
   const due=field(f,'Due date',round?.due??M.day(),'date');due.required=true;
   if(round){const del=toggle(f,'Remove this revision round',false);return ()=>{
    if(!M.isDate(due.value))return false;return this.change(p=>{const n=p.nodes.find(n=>n.id===node.id);if(!n)return;
     if(del.checked)n.rounds=n.rounds.filter(x=>x.id!==round.id);else {const x=n.rounds.find(x=>x.id===round.id);if(x)x.due=due.value;}
    });};
   }
   return ()=>{if(!M.isDate(due.value))return false;return this.change(p=>{p.nodes.find(n=>n.id===node.id)?.rounds.push({id:M.id(),due:due.value,done:'',cycle:'',number:0});});};
  });
 }
 revisions(card,head){
  btn(head,'New revision cycle',()=>this.cycleEditor(), 'mod-cta');
  const p=this.plan, today=M.day(), all=M.dueRounds(p), byCycle=new Map(p.cycles.map(c=>[c.id,c]));
  const active=all.filter(r=>!byCycle.get(r.cycle)?.archived);
  const overall=M.cycleStats(active,today);
  const tiles=el(card,'div',undefined,'spl-tiles');
  for(const [label,value] of [['Overdue',overall.overdue],['Due today',overall.dueToday],['Next pending',overall.next||'None'],['Rounds done',overall.complete+' / '+overall.all]]){
   const tile=el(tiles,'div');el(tile,'span',label,'spl-muted');el(tile,'strong',String(value));
  }
  if(p.cycles.length){
   const catalog=el(card,'details',undefined,'spl-cycles');catalog.open=true;
   el(catalog,'summary','Revision cycle progress');
   for(const c of p.cycles){
    const stat=M.cycleStats(all.filter(r=>r.cycle===c.id),today);
    const row=el(catalog,'div',undefined,'spl-record');
    const info=el(row,'div',undefined,'spl-record-details');
    el(info,'strong',c.name+(c.archived?' · Archived':''));
    el(info,'span',stat.complete+' / '+stat.all+' rounds · '+stat.completeTopics+' / '+stat.topics+' topics fully revised · '+stat.overdue+' overdue','spl-muted');
    el(info,'span','Started '+c.start+' · offsets '+c.offsets.map(v=>'+'+v+'d').join(', ')+(stat.next?' · Next '+stat.next:''),'spl-muted');
    if(stat.all){const bar=el(info,'progress');bar.max=stat.all;bar.value=stat.complete;bar.setAttribute('aria-label',c.name+' completed rounds');}
    btn(row,'View rounds',()=>{this.cycle=c.id;this.rev='all';this.draw();});
    btn(row,'Edit cycle',()=>this.cycleEditor(c));
    btn(row,'Repeat',()=>this.cycleEditor(undefined,c));
   }
  }else el(card,'p','Start a named revision cycle for all topics, one subject, or a chosen topic. You can run several cycles at the same time.','spl-muted');
  const filters=el(card,'div',undefined,'spl-actions');
  const filter=select(filters,'Rounds',[['pending','Pending'],['due','Due now'],['overdue','Overdue'],['upcoming','Upcoming'],['done','Completion history'],['all','All']],this.rev);
  filter.addEventListener('change',()=>{this.rev=filter.value;this.draw();});
  const cycles=[['active','Active cycles and one-offs'],['all','All cycles and one-offs'],['one','One-offs'],...p.cycles.map(c=>[c.id,c.name+(c.archived?' (archived)':'')])];
  if(!cycles.some(([key])=>key===this.cycle))this.cycle='active';
  const chosen=select(filters,'Cycle',cycles,this.cycle);chosen.addEventListener('change',()=>{this.cycle=chosen.value;this.draw();});
  const q=all.filter(r=>this.cycle==='all'||(this.cycle==='active'?!byCycle.get(r.cycle)?.archived:this.cycle==='one'?!r.cycle:r.cycle===this.cycle));
  const list=q.filter(r=>this.rev==='all'||(this.rev==='done'?!!r.done:!r.done&&(
   this.rev==='due'?r.due<=today:this.rev==='overdue'?r.due<today:this.rev==='upcoming'?r.due>today:true)));
  if(this.rev==='done')list.sort((a,b)=>b.done.localeCompare(a.done));
  if(!list.length)el(card,'p','No rounds match these filters.','spl-muted');
  for(const r of list){
   const row=el(card,'div',undefined,'spl-record');
   const c=byCycle.get(r.cycle);
   const no=r.number||r.node.rounds.filter(x=>x.cycle===r.cycle).findIndex(x=>x.id===r.id)+1;
   const details=el(row,'div',undefined,'spl-record-details');
   el(details,'strong',r.node.title+' · Round '+no);
   el(details,'span',[c?.name??'One-off',this.breadcrumb(r.node),r.done?'Completed '+r.done+' (due '+r.due+')':(r.due<today?'Overdue · ':r.due===today?'Due today · ':'Due ')+r.due].join(' · '),!r.done&&r.due<today?'spl-overdue':'spl-muted');
   btn(row,r.done?'Undo':'Done',()=>this.choose(this.change(p=>{const found=p.nodes.find(n=>n.id===r.node.id)?.rounds.find(q=>q.id===r.id);if(found)found.done=found.done?'':M.day();})));
   btn(row,'Edit',()=>this.revisionEditor(r.node,r));
  }
 }
 cycleEditor(old,template){
  const sample=old??template;
  this.edit(old?'Edit revision cycle':template?'Repeat revision cycle':'New revision cycle',f=>{
   const name=field(f,'Cycle name',old?.name??(template?template.name+' (repeat)':''));name.required=true;name.maxLength=100;
   if(old){
    const archived=toggle(f,'Archive cycle (keep its completion history)',old.archived);
    el(f,'p','Archiving removes the cycle from the active queue but never deletes its rounds. To move an upcoming round, use its Edit button.','spl-muted');
    const available=M.children(this.plan,'').filter(x=>M.leavesIn(this.plan,x.id).some(n=>!n.rounds.some(r=>r.cycle===old.id)));
    const subject=select(f,'Attach existing subject',[['','No change'],...available.map(x=>[x.id,x.title])],'');
    subject.disabled=!available.length;
    if(available.length)el(f,'p','Schedules missing topics from this subject using the original cycle start and offsets. Existing rounds do not change. New rounds can already be overdue.','spl-muted');
    return ()=>{if(!M.str(name.value))return false;return this.change(p=>{const c=p.cycles.find(x=>x.id===old.id);if(c){c.name=name.value;c.archived=archived.checked;if(subject.value)M.attachSubject(p,c.id,subject.value);}});};
   }
   const start=field(f,'Cycle start',M.day(),'date');start.required=true;
   const offsets=field(f,'Round offsets in days', (sample?.offsets??this.plan.prefs.revisionDays).join(', '));offsets.required=true;
   el(f,'p','Example: 0, 7, 30 means on the start date, 7 days later, and 30 days later.','spl-muted');
   const scope=select(f,'Build cycle for',[['','All syllabus topics'],...this.plan.nodes.map(n=>[n.id,this.breadcrumb(n)])],
    this.plan.nodes.some(n=>n.id===sample?.scope)?sample.scope:'');
   const preview=el(f,'p',undefined,'spl-muted');
   const fill=()=>{const n=M.leavesIn(this.plan,scope.value).length;const count=M.cleanOffsets(offsets.value.trim().split(',').filter(x=>x.trim()).map(Number)).length;preview.textContent=n+' topics × '+count+' rounds = '+(n*count)+' scheduled reviews.';};
   offsets.addEventListener('input',fill);scope.addEventListener('change',fill);fill();
   return ()=>{
    const parts=offsets.value.split(',');const next=parts.map(x=>Number(x.trim()));
    if(!M.str(name.value)||!M.isDate(start.value)||!next.length||next.length>12||parts.some(x=>!x.trim())||next.some(v=>!Number.isInteger(v)||v<0||v>3650)){
      new Notice('Enter a cycle name, start date and up to 12 whole-number offsets (0–3,650).');return false;
    }
    if(!M.leavesIn(this.plan,scope.value).length){new Notice('Add a syllabus topic before creating a revision cycle.');return false;}
    return this.change(p=>{const c=M.createCycle(p,{name:name.value,start:start.value,offsets:next,scope:scope.value});if(c){this.cycle=c.id;this.rev='all';}});
   };
  });
 }
 workbench(root,controls){
  const p=this.plan;
  const top=el(root,'section',undefined,'spl-workbench');top.setAttribute('aria-label','Current revisions by subject');
  const h=el(top,'div',undefined,'spl-hero');const text=el(h,'div');
  el(text,'span','REVISION WORKSPACE','spl-kicker');el(text,'h2','What to revise next');el(text,'p','See what is due, what to read, and what to practise for each subject.');
  const all=el(h,'div',undefined,'spl-hero-tally'), rows=M.dueRounds(p).filter(r=>!p.cycles.some(c=>c.id===r.cycle&&c.archived));const stat=M.cycleStats(rows);
  for(const [value,label] of [[stat.overdue,'Overdue'],[stat.dueToday,'Due today'],[stat.complete,'Rounds done']]){const box=el(all,'div');el(box,'strong',String(value));el(box,'small',label);}
  const quick=el(top,'div',undefined,'spl-quick spl-actions');
  btn(quick,'+ '+this.label(0),()=>this.nodeEditor('',0),'mod-cta');
  btn(quick,'+ Reading material',()=>this.resourceEditor('materials'));
  btn(quick,'+ Question bank',()=>this.resourceEditor('banks'));
  const cards=el(top,'div',undefined,'spl-work-grid');
  for(const subject of M.children(p,'')){
   const data=M.stages(p,subject.id), selection=this.stage.get(this.key+':'+subject.id)??'', selected=data.list.find(v=>v.key===selection)||data.list.find(v=>v.key===data.active);
   const card=el(cards,'article',undefined,'spl-subject');el(card,'h3',subject.title);
   const opt=select(card,'Revision stage for '+subject.title,[['','Follow next pending round'],...data.list.map(v=>[v.key,v.name])],selection&&data.list.some(v=>v.key===selection)?selection:'');
   opt.disabled=!data.list.length;opt.addEventListener('change',()=>{this.stage.set(this.key+':'+subject.id,opt.value);this.draw();});
   const info=el(card,'div',undefined,'spl-stage');
   el(info,'strong',selected?.name??'Before first revision');
   if(selected){const done=selected.rows.filter(r=>r.done).length;el(info,'span',done+' / '+selected.rows.length+' topic rounds done','spl-muted');}
   else el(info,'span','No revision rounds scheduled','spl-muted');
   const stage=selected?.key??'baseline', reading=p.materials.filter(x=>M.matchesSubject(x,subject.id)), questions=p.banks.filter(x=>M.matchesSubject(x,subject.id));
   const check=M.checkKey(subject.id,stage);
   const nextReading=reading.find(x=>!x.checks[check]), nextBank=questions.find(x=>!x.checks[check]);
   const next=nextReading??nextBank, step=el(info,'div',undefined,'spl-milestone');
   el(step,'span',nextReading?'Reading material':nextBank?'Question banks':reading.length||questions.length?'Done':'No resources linked','spl-kicker');
   if(next)el(step,'strong',next.name);
   else if(reading.length||questions.length)el(step,'strong','Reading and practice complete');
   for(const [key,title] of [['materials','Reading material'],['banks','Question banks']]){
    const group=el(card,'div',undefined,'spl-subject-resources');el(group,'span',title,'spl-kicker');
    const resources=key==='materials'?reading:questions;
    if(resources.length){const done=resources.filter(x=>x.checks[check]).length;el(group,'small',done===resources.length?'Done':done+' / '+resources.length+' done','spl-muted');}
    if(!resources.length){el(group,'small','Nothing linked yet','spl-muted');continue;}
    for(const b of resources)this.checkResource(group,key,b,subject,stage);
   }
  }
  if(!cards.childElementCount)el(cards,'p','Add a subject to get started. Then link reading material and question banks and set up a revision cycle.','spl-muted');
 }
 checkResource(parent,key,b,subject,stage,label=b.name){
  const check=M.checkKey(subject.id,stage), checked=!!b.checks[check];
  const row=el(parent,'div',undefined,'spl-resource-check');const cb=toggle(row,label,checked);cb.setAttribute('aria-label','Mark '+b.name+' done for '+subject.title+' · '+(stage==='baseline'?'before first revision':'this round'));
  cb.addEventListener('change',()=>this.choose(this.change(p=>{const found=p[key].find(x=>x.id===b.id);if(found&&M.matchesSubject(found,subject.id)){if(cb.checked)found.checks[check]=M.day();else delete found.checks[check];}})));
  el(row,'span',checked?'Done':'Not done',checked?'spl-indicator is-done':'spl-indicator');
 }
 materials(card,head){this.resources(card,head,'materials');}
 banks(card,head){this.resources(card,head,'banks');}
 resources(card,head,key){
  const isBank=key==='banks';
  if(!this.plan[key].length)el(card,'p',isBank?'No question banks yet. Use the quick add above.':'No reading material yet. Use the quick add above.','spl-muted');
  for(const b of this.plan[key]){
   const row=el(card,'div',undefined,'spl-record'), detail=el(row,'div',undefined,'spl-record-details');
   const all=b.topic===M.ALL_SUBJECTS, subjects=M.children(this.plan,'').filter(s=>M.matchesSubject(b,s.id));
   if(all){
    el(detail,'span','All subjects','spl-kicker');el(detail,'strong',b.name);
    const list=el(detail,'details',undefined,'spl-shared-checks');el(list,'summary','Completion by subject');list.open=true;
    for(const subject of subjects)this.lowerCheck(list,key,b,subject,subject.title);
    if(!subjects.length)el(list,'small','Completion appears as subjects are added.','spl-muted');
   }else if(subjects.length){
    el(detail,'span',subjects[0].title,'spl-kicker');this.lowerCheck(detail,key,b,subjects[0]);
   }else{
    el(detail,'span','Unlinked','spl-kicker');el(detail,'strong',b.name);
   }
   if(b.total!=null){
    el(detail,'span',isBank?b.done+' / '+b.total+' done':b.total+' units','spl-muted');
    if(isBank){const bar=el(detail,'progress');bar.max=b.total;bar.value=b.done;bar.setAttribute('aria-label',b.name+' question progress');
    const increment=btn(row,'+1',()=>this.choose(this.change(p=>{const x=p.banks.find(x=>x.id===b.id);if(x&&x.total!=null)x.done=Math.min(x.total,x.done+1);})));increment.disabled=b.done>=b.total;}
   }
   if(b.notes)el(detail,'span',b.notes,'spl-muted');
   btn(row,'Edit',()=>this.resourceEditor(key,b));
  }
 }
 lowerCheck(parent,key,b,subject,label){
  const data=M.stages(this.plan,subject.id);
  const pick=data.list.find(v=>v.key===this.stage.get(this.key+':'+subject.id))??data.list.find(v=>v.key===data.active);
  this.checkResource(parent,key,b,subject,pick?.key??'baseline',label);
 }
 resourceEditor(key,old){
  const bank=key==='banks', label=bank?'question bank':'reading material';
  this.edit((old?'Edit ':'Add ')+label,f=>{
   const n=field(f,bank?'Question-bank name':'Reading material name',old?.name??'');n.required=true;n.maxLength=100;
   const subjects=M.children(this.plan,'');
   const topic=select(f,'Linked subject',[['','Select a subject'],[M.ALL_SUBJECTS,'All subjects'],...subjects.map(s=>[s.id,s.title])],old?.topic??'');topic.required=true;
   el(f,'p','All subjects includes subjects you add later. Completion is separate for each subject and round.','spl-muted');
   const opt=el(f,'details',undefined,'spl-optional');el(opt,'summary','Optional');opt.open=old?.total!=null;
   const total=field(opt,bank?'Total questions':'Total units',String(old?.total??''),'number');total.min=1;total.max=100000;
   const done=bank?field(opt,'Completed questions',String(old?.done??0),'number'):null;
   if(done){done.min=0;done.max=Number(total.value)||0;total.addEventListener('input',()=>{done.max=Number(total.value)||0;opt.open=true;if(!total.value)done.value='0';});}
   const notes=field(opt,'Notes',old?.notes??'','textarea');notes.maxLength=500;
   const del=old?toggle(f,'Remove this '+label,false):null;
   if(del)del.addEventListener('change',()=>{topic.required=!del.checked;});
   return ()=>{
    if(!M.str(n.value)||(!del?.checked&&topic.value!==M.ALL_SUBJECTS&&!subjects.some(s=>s.id===topic.value)))return false;
    return this.change(p=>{
     if(del?.checked){p[key]=p[key].filter(b=>b.id!==old.id);return;}
     const value={id:old?.id??M.id(),name:n.value,total:total.value?Number(total.value):null,done:Number(done?.value??0),topic:topic.value,notes:notes.value,checks:p[key].find(x=>x.id===old?.id)?.checks??{}};
     if(old)p[key]=p[key].map(x=>x.id===old.id?value:x);else p[key].push(value);
    });
   };
  });
 }
}
