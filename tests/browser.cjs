/* Optional local smoke test: set PLAYWRIGHT_DIR to its module path and CHROMIUM_PATH to the browser executable. */
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_DIR??'playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 for(const width of [360,1024]){
  const page=await browser.newPage({viewport:{width,height:820}});page.setDefaultTimeout(5000);
  await page.setContent('<main id="note"></main><div id="modals"></div>');
  await page.addStyleTag({content:readFileSync('styles.css','utf8')});
  await page.addScriptTag({content:
  `const module={exports:{}};class MockPlugin{constructor(){this.app={};}loadData(){return Promise.resolve(window.stored??null);}saveData(data){window.stored=JSON.parse(JSON.stringify(data));return Promise.resolve();}registerMarkdownCodeBlockProcessor(lang,cb){this.block=[lang,cb];}addCommand(){}}
   class MockChild{constructor(el){this.containerEl=el;}}
   class MockModal{open(){this.contentEl=document.createElement('div');this.contentEl.setAttribute('role','dialog');document.querySelector('#modals').append(this.contentEl);this.onOpen();}close(){this.onClose();this.contentEl.remove();}}
   class MockNotice{constructor(message){window.errors.push(message);}}
   const require=()=>({Plugin:MockPlugin,MarkdownRenderChild:MockChild,Modal:MockModal,Notice:MockNotice}); window.errors=[];\n`+
   readFileSync('main.js','utf8')+
  `\nwindow.loadBoard=async()=>{const plugin=new module.exports;await plugin.onload();if(plugin.block[0]!=='study-planner-dashboard')throw new Error('incorrect plugin entry');plugin.block[1]('',document.querySelector('#note'),{addChild(c){c.onload();}});};`});
  await page.evaluate(()=>window.loadBoard());
  const note=page.locator('#note');
  const dialog=page.getByRole('dialog');
  const save=async()=>{await dialog.getByRole('button',{name:'Save',exact:true}).click();try{await dialog.waitFor({state:'hidden'});}catch(e){console.error(await page.evaluate(()=>window.errors)); throw e;}};
  await note.getByRole('button',{name:'Customize'}).click();
  await dialog.getByLabel('Nested labels, separated by commas').fill('Reading, LOS, Concept');
  await save();
  await note.getByRole('button',{name:'Add Subject'}).click();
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
  await rev.getByLabel('Rounds',{exact:true}).selectOption('done');
  assert.equal(await rev.getByRole('button',{name:'Undo',exact:true}).count(),1);
  await note.getByRole('button',{name:'Add question bank'}).click();await dialog.getByLabel('Question-bank name').fill('Practice bank');
  await dialog.getByLabel('Total questions').fill('30');await dialog.getByLabel('Completed questions').fill('5');
  const link=dialog.getByLabel('Linked syllabus item');await link.selectOption({label:'Fixed Income › Bond valuation › Explain duration'});
  await save();
  const bank=note.getByRole('region',{name:'Question banks'});await bank.getByRole('button',{name:'+1',exact:true}).click();
  await bank.getByText(/6 \/ 30 done/).waitFor();
  await note.getByRole('button',{name:'New plan',exact:true}).click();await dialog.getByLabel('Plan name').fill('Language practice');await save();
  await note.getByText('No syllabus items yet.').waitFor();
  await note.getByLabel('Study plan',{exact:true}).selectOption({label:'My study plan'});
  await bank.getByText(/6 \/ 30 done/).waitFor();
  await page.evaluate(()=>window.loadBoard());
  await note.getByText('Explain duration',{exact:true}).waitFor();
  await bank.getByText(/6 \/ 30 done/).waitFor();
  await rev.getByLabel('Rounds',{exact:true}).selectOption('done');
  assert.equal(await rev.getByRole('button',{name:'Undo',exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false);
  assert.deepEqual(await page.evaluate(()=>window.errors),[]);
  await page.close();console.log(width+'px: nested labels and progress; two named cycles; revision history; linked bank; isolation and reload.');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
