/* Optional local smoke test: set PLAYWRIGHT_DIR to its module path and CHROMIUM_PATH to the browser executable. */
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_DIR??'playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 for(const width of [360,1024]){
  const page=await browser.newPage({viewport:{width,height:820}});page.setDefaultTimeout(5000);
  await page.setContent('<main id="note"></main><aside id="pinned"></aside><aside id="ca"></aside><aside id="cfa"></aside><aside id="linked"></aside><div id="modals"></div>');
  await page.addStyleTag({content:readFileSync('styles.css','utf8')});
  await page.addScriptTag({content:
  `const module={exports:{}};class MockPlugin{constructor(){this.app={};}loadData(){return Promise.resolve(window.stored??null);}saveData(data){window.stored=JSON.parse(JSON.stringify(data));return Promise.resolve();}registerMarkdownCodeBlockProcessor(lang,cb){this.block=[lang,cb];}addCommand(cmd){(this.commands??={})[cmd.id]=cmd;}}
   class MockChild{constructor(el){this.containerEl=el;}}
   class MockModal{open(){this.contentEl=document.createElement('div');this.contentEl.setAttribute('role','dialog');document.querySelector('#modals').append(this.contentEl);this.onOpen();}close(){this.onClose();this.contentEl.remove();}}
   class MockNotice{constructor(message){window.errors.push(message);}}
   const require=()=>({Plugin:MockPlugin,MarkdownRenderChild:MockChild,Modal:MockModal,Notice:MockNotice}); window.errors=[];\n`+
   readFileSync('main.js','utf8')+
  `\nwindow.loadBoard=async()=>{const plugin=new module.exports;await plugin.onload();if(plugin.block[0]!=='study-planner-dashboard')throw new Error('incorrect plugin entry');plugin.block[1]('plan: default',document.querySelector('#note'),{addChild(c){c.onload();}});window.pinBoard=(block)=>plugin.block[1](block,document.querySelector('#pinned'),{addChild(c){c.onload();}});window.renderNote=(id,source,sourcePath)=>plugin.block[1](source,document.getElementById(id),{sourcePath,addChild(c){c.onload();}});window.insertBoard=()=>{window.inserted='';plugin.commands['insert-dashboard'].editorCallback({replaceSelection(text){window.inserted=text}});};};`});
  await page.evaluate(()=>window.loadBoard());
  const note=page.locator('#note');
  const dialog=page.getByRole('dialog');
  const save=async()=>{await dialog.getByRole('button',{name:'Save',exact:true}).click();try{await dialog.waitFor({state:'hidden'});}catch(e){console.error(await page.evaluate(()=>window.errors)); throw e;}};
  await note.getByRole('button',{name:'Customize'}).click();
  await dialog.getByLabel('Nested labels, separated by commas').fill('Reading, LOS, Concept');
  await save();
  await note.getByRole('button',{name:'+ Subject'}).click();
  await dialog.getByLabel('Subject',{exact:true}).fill('Fixed Income');await save();
  await note.getByRole('button',{name:'Add Reading'}).click();
  await dialog.getByLabel('Reading',{exact:true}).fill('Bond valuation');await save();
  await note.getByRole('button',{name:'Add LOS'}).click();
  await dialog.getByLabel('LOS',{exact:true}).fill('Explain duration');await save();
  await note.getByLabel('Status for Explain duration',{exact:true}).selectOption('Done');
  await note.getByRole('progressbar',{name:'Fixed Income completion:100 percent'}).waitFor();
  const makeCycle=async name=>{
    await note.getByRole('button',{name:'New revision cycle'}).click();
    await dialog.getByLabel('Cycle name').fill(name);
    await dialog.getByLabel('Round offsets in days').fill('0, 7');
    await save();
  };
  await makeCycle('Round 1 prep');await makeCycle('Final review');
  const rev=note.getByRole('region',{name:'Revision cycles'});
  assert.match(await rev.innerText(),/Final review/);assert.match(await rev.innerText(),/Round 1 prep/);
  const two=rev.getByRole('button',{name:'Done',exact:true});assert.equal(await two.count(),2);
  await two.first().click();await rev.getByRole('button',{name:'Undo',exact:true}).waitFor();
  await note.getByRole('button',{name:'+ Subject'}).click();
  await dialog.getByLabel('Subject',{exact:true}).fill('Portfolio Management');await save();
  const cycleRecord=rev.locator('.spl-record').filter({hasText:'Final review'}).filter({has:page.getByRole('button',{name:'Edit cycle',exact:true})});
  const existing=await page.evaluate(()=>window.stored.plans.default.nodes.find(n=>n.title==='Explain duration').rounds);
  await cycleRecord.getByRole('button',{name:'Edit cycle',exact:true}).click();
  await dialog.getByLabel('Attach existing subject').selectOption({label:'Portfolio Management'});
  await save();
  const after=await page.evaluate(()=>window.stored.plans.default.nodes);
  assert.deepEqual(after.find(n=>n.title==='Explain duration').rounds,existing);
  const added=after.find(n=>n.title==='Portfolio Management').rounds;
  assert.equal(added.length,2);
  assert.ok(added.every(r=>!r.done));
  assert.equal(added[0].due,existing.find(r=>r.cycle===added[0].cycle&&r.number===1).due);
  await rev.getByLabel('Rounds',{exact:true}).selectOption('done');
  assert.equal(await rev.getByRole('button',{name:'Undo',exact:true}).count(),1);
  await note.getByRole('button',{name:'+ Question bank'}).click();await dialog.getByLabel('Question-bank name').fill('Practice bank');
  await dialog.getByText('Optional',{exact:true}).click();
  await dialog.getByLabel('Total questions').fill('30');await dialog.getByLabel('Completed questions').fill('5');
  const link=dialog.getByLabel('Linked subject');await link.selectOption({label:'Fixed Income'});
  await save();
  await note.getByRole('button',{name:'+ Reading material'}).click();
  await dialog.getByLabel('Reading material name').fill('Core textbook');
  await dialog.getByLabel('Linked subject').selectOption({label:'Fixed Income'});
  assert.equal(await dialog.getByLabel('Total units').isVisible(),false);
  await save();
  const work=note.getByRole('region',{name:'Current revisions by subject'});
  const stages=work.getByLabel('Revision stage for Fixed Income');
  const opts=await stages.locator('option').evaluateAll(xs=>xs.map(x=>[x.value,x.textContent]));
  const a=opts.find(x=>x[1]==='Final review · Round 1')[0], b=opts.find(x=>x[1]==='Final review · Round 2')[0];
  await stages.selectOption(a);
  const reading=work.getByRole('checkbox',{name:/Mark Core textbook done/}), practice=work.getByRole('checkbox',{name:/Mark Practice bank done/});
  await reading.check();await reading.isChecked().then(x=>assert.equal(x,true));
  await practice.check();
  await stages.selectOption(b);
  assert.equal(await reading.isChecked(),false);assert.equal(await practice.isChecked(),false);
  await stages.selectOption(a);assert.equal(await reading.isChecked(),true);assert.equal(await practice.isChecked(),true);
  assert.equal(await note.getByRole('heading',{name:'Study Dashboard',exact:true}).count(),0);
  const bank=note.getByRole('region',{name:'Question banks'});await bank.getByRole('button',{name:'+1',exact:true}).click();
  await bank.getByText(/6 \/ 30 done/).waitFor();
  const shared=async(command,label,name)=>{
   await note.getByRole('button',{name:command,exact:true}).click();
   await dialog.getByLabel(label).fill(name);
   await dialog.getByLabel('Linked subject').selectOption({label:'All subjects'});
   if(name==='Shared question bank'){
    await dialog.getByText('Optional',{exact:true}).click();
    await dialog.getByLabel('Total questions').fill('20');
    await dialog.getByLabel('Completed questions').fill('3');
   }
   await save();
  };
  await shared('+ Reading material','Reading material name','Shared reading');
  await shared('+ Question bank','Question-bank name','Shared question bank');
  const subjectCard=name=>work.locator('article').filter({has:page.getByRole('heading',{name,exact:true})});
  const chooseStage=async(name,regex)=>{
   const stage=subjectCard(name).getByLabel('Revision stage for '+name);
   const option=(await stage.locator('option').evaluateAll(options=>options.map(x=>[x.value,x.textContent]))).find(x=>regex.test(x[1]));
   await stage.selectOption(option[0]);
  };
  const subjectCheck=(subject,item)=>subjectCard(subject).getByRole('checkbox',{name:new RegExp('Mark '+item+' done')});
  for(const name of ['Fixed Income','Portfolio Management'])await chooseStage(name,/Final review · Round 1/);
  for(const item of ['Shared reading','Shared question bank']){
   await subjectCheck('Fixed Income',item).check();
   assert.equal(await subjectCheck('Portfolio Management',item).isChecked(),false);
   await chooseStage('Fixed Income',/Final review · Round 2/);
   assert.equal(await subjectCheck('Fixed Income',item).isChecked(),false);
   await chooseStage('Fixed Income',/Final review · Round 1/);
   assert.equal(await subjectCheck('Fixed Income',item).isChecked(),true);
  }
  for(const name of ['Equity','Derivatives']){
   await note.getByRole('button',{name:'+ Subject',exact:true}).click();
   await dialog.getByLabel('Subject',{exact:true}).fill(name);await save();
  }
  for(const [region,item] of [['Reading Material','Shared reading'],['Question banks','Shared question bank']]){
   const record=note.getByRole('region',{name:region,exact:true}).locator('.spl-record').filter({hasText:item});
   await record.getByRole('checkbox',{name:new RegExp(item+' done for Equity')}).check();
   assert.equal(await subjectCheck('Equity',item).isChecked(),true);
   assert.equal(await subjectCheck('Derivatives',item).isChecked(),false);
   await record.getByRole('button',{name:'Edit',exact:true}).click();
   await dialog.getByLabel('Linked subject').selectOption({label:'Equity'});await save();
   await record.getByRole('button',{name:'Edit',exact:true}).click();
   await dialog.getByLabel('Linked subject').selectOption({label:'All subjects'});await save();
   assert.equal(await subjectCheck('Equity',item).isChecked(),true);
   assert.equal(await subjectCheck('Derivatives',item).isChecked(),false);
  }
  await note.getByText('9 / 50 questions',{exact:true}).waitFor();
  await note.getByRole('button',{name:'Pin to note',exact:true}).click();
  const pinnedBlock=await dialog.getByLabel('Dashboard block').inputValue();assert.match(pinnedBlock,/plan: default/);
  await page.evaluate(block=>{document.querySelector('#modals').replaceChildren();window.pinBoard(block);},pinnedBlock);
  const pinned=page.locator('#pinned');
  await pinned.getByRole('heading',{name:'Fixed Income',exact:true}).waitFor();
  await page.evaluate(()=>window.loadBoard());
  await note.getByText('Explain duration',{exact:true}).waitFor();
  await bank.getByText(/6 \/ 30 done/).waitFor();
  await rev.getByLabel('Rounds',{exact:true}).selectOption('done');
  assert.equal(await rev.getByRole('button',{name:'Undo',exact:true}).count(),1);
  await page.evaluate(()=>{window.renderNote('ca','','CA.md');window.renderNote('cfa','','CFA.md');});
  const ca=page.locator('#ca'), cfa=page.locator('#cfa'), linked=page.locator('#linked');
  await ca.getByText('Create a separate dashboard for this note', {exact:false}).waitFor();
  await cfa.getByRole('button',{name:'Set up dashboard'}).click();
  await dialog.getByLabel('Dashboard setup').selectOption({label:'Link an existing plan'});
  await dialog.getByLabel('Existing plan').selectOption({label:'My study plan'});await save();
  await cfa.getByRole('heading',{name:'Fixed Income',exact:true}).waitFor();
  assert.equal(await ca.getByRole('heading',{name:'Fixed Income',exact:true}).count(),0);
  await ca.getByRole('button',{name:'Set up dashboard'}).click();
  await dialog.getByLabel('Dashboard name').fill('CA');await save();
  await ca.getByRole('button',{name:'+ Subject',exact:true}).click();await dialog.getByLabel('Subject',{exact:true}).fill('Direct Tax');await save();
  await ca.getByRole('heading',{name:'Direct Tax',exact:true}).waitFor();
  assert.equal(await cfa.getByRole('heading',{name:'Direct Tax',exact:true}).count(),0);
  await page.evaluate(()=>window.insertBoard());await dialog.getByLabel('Dashboard name').fill('New dashboard from command');await save();
  const inserted=await page.evaluate(()=>window.inserted);
  assert.match(inserted,/plan: [a-f0-9]{32}/);
  await page.evaluate(()=>window.insertBoard());await dialog.getByLabel('Dashboard setup').selectOption({label:'Link an existing plan'});
  await dialog.getByLabel('Existing plan').selectOption({label:'CA'});await save();
  const insertedLink=await page.evaluate(()=>window.inserted);
  assert.notEqual(inserted,insertedLink);
  await page.evaluate(async block=>{await window.loadBoard();window.renderNote('ca','','CA.md');window.renderNote('cfa','','CFA.md');window.renderNote('linked',block,'New path after rename.md');},insertedLink);
  await ca.getByRole('heading',{name:'Direct Tax',exact:true}).waitFor();
  await cfa.getByRole('heading',{name:'Fixed Income',exact:true}).waitFor();
  await ca.getByText('No question banks yet.',{exact:false}).waitFor();
  for(const item of ['Shared reading','Shared question bank']){
   const check=cfa.locator('article').filter({has:page.getByRole('heading',{name:'Equity',exact:true})}).getByRole('checkbox',{name:new RegExp(item+' done')});
   assert.equal(await check.isChecked(),true);
  }
  await linked.getByRole('heading',{name:'Direct Tax',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false);
  assert.deepEqual(await page.evaluate(()=>window.errors),[]);
  await page.close();console.log(width+'px: nested labels and progress; two named cycles; revision history; linked bank; isolation and reload.');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
