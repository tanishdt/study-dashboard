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
  `const module={exports:{}};class MockPlugin{constructor(){
    this.app={vault:{getAbstractFileByPath:p=>window.notes[p]?.file??null,getMarkdownFiles:()=>Object.values(window.notes).map(n=>n.file),cachedRead:async f=>window.notes[f.path].text,process:async(f,fn)=>{const n=window.notes[f.path];n.text=fn(n.text);},create:async(p,t)=>{if(window.notes[p])throw Error('Exists');return window.seedNote(p,t);}},workspace:{getActiveFile:()=>window.notes[window.activeNote]?.file,getActiveViewOfType:()=>window.notes[window.activeNote]?.view,getLeaf:()=>({openFile:async f=>{window.activeNote=f.path;window.opens.push(f.path);}})}};
   }loadData(){return Promise.resolve(window.stored??null);}saveData(data){window.stored=JSON.parse(JSON.stringify(data));return Promise.resolve();}registerMarkdownCodeBlockProcessor(lang,cb){this.block=[lang,cb];}addCommand(cmd){(this.commands??={})[cmd.id]=cmd;}}
   class MockChild{constructor(el){this.containerEl=el;}}
   class MockModal{open(){this.contentEl=document.createElement('div');this.contentEl.setAttribute('role','dialog');document.querySelector('#modals').append(this.contentEl);this.onOpen();}close(){this.onClose();this.contentEl.remove();}}
   class MockNotice{constructor(message){window.errors.push(message);}}
   const require=()=>({Plugin:MockPlugin,MarkdownRenderChild:MockChild,Modal:MockModal,Notice:MockNotice}); window.errors=[];window.notes={};window.opens=[];window.activeNote=null;
   window.seedNote=(path,text)=>{const n={file:{path,extension:'md'},text,mode:'source'};n.view={file:n.file,getMode:()=>n.mode,editor:{getValue:()=>n.text,offsetToPos:offset=>offset,replaceRange:(value,from,to)=>{n.fromEditor=true;n.text=n.text.slice(0,from)+value+n.text.slice(to);}}};window.notes[path]=n;return n.file;};\n`+
   readFileSync('main.js','utf8')+
  `\nwindow.loadBoard=async()=>{const plugin=new module.exports;await plugin.onload();if(plugin.block[0]!=='study-planner-dashboard')throw new Error('incorrect plugin entry');plugin.block[1]('plan: default',document.querySelector('#note'),{addChild(c){c.onload();}});window.pinBoard=(block)=>plugin.block[1](block,document.querySelector('#pinned'),{addChild(c){c.onload();}});window.renderNote=(id,source,sourcePath)=>plugin.block[1](source,document.getElementById(id),{sourcePath,addChild(c){c.onload();}});window.command=id=>plugin.commands[id].callback();window.insertBoard=()=>{window.inserted='';plugin.commands['insert-dashboard'].editorCallback({replaceSelection(text){window.inserted=text}});};};`});
  await page.evaluate(()=>window.loadBoard());
  const note=page.locator('#note');
  const dialog=page.getByRole('dialog');
  const save=async()=>{await dialog.getByRole('button',{name:'Save',exact:true}).click();try{await dialog.waitFor({state:'hidden'});}catch(e){console.error(await page.evaluate(()=>window.errors)); throw e;}};
  const more=note.getByRole('button',{name:'More: scheduling, resources and settings'});
  const addSubject=async name=>{await note.getByRole('button',{name:'+ Subject',exact:true}).click();await dialog.getByLabel('Subject name').fill(name);await save();};
  await note.getByRole('heading',{name:'Revision tracker'}).waitFor();
  assert.equal(await note.getByRole('region',{name:'Revision cycles'}).count(),0);
  await addSubject('Quantitative Methods');await addSubject('Ethics');
  const quant=note.getByRole('article',{name:'Quantitative Methods'});
  const ethics=note.getByRole('article',{name:'Ethics'});
  await ethics.getByText('Cycle 1',{exact:true}).waitFor();
  await ethics.getByRole('button',{name:'Complete revision for Ethics'}).click();
  await ethics.getByText('Cycle 2',{exact:true}).waitFor();
  await ethics.getByRole('button',{name:'Undo last revision for Ethics'}).click();
  await ethics.getByText('Cycle 1',{exact:true}).waitFor();
  await ethics.getByRole('button',{name:'Complete revision for Ethics'}).click();
  await ethics.getByText('Cycle 2',{exact:true}).waitFor();
  for(const [topic,cycle] of [['Probability',2],['Hypothesis testing',1]]){
   await quant.getByRole('button',{name:'Add topic to Quantitative Methods'}).click();
   await dialog.getByLabel('Topic name').fill(topic);
   await dialog.getByLabel('Current revision cycle').fill(String(cycle));await save();
  }
  await quant.getByText('Cycles 1–2',{exact:true}).waitFor();
  await quant.getByRole('button',{name:'Complete revision for Hypothesis testing'}).click();
  await quant.getByText('Cycle 2',{exact:true}).first().waitFor();
  assert.equal(await quant.getByText('Cycle 2',{exact:true}).count(),3);
  await quant.getByRole('button',{name:'Collapse Quantitative Methods'}).click();
  assert.equal(await quant.getByText('Probability',{exact:true}).count(),0);
  await quant.getByRole('button',{name:'Expand Quantitative Methods'}).click();
  await quant.getByRole('button',{name:'Edit Probability',exact:true}).click();
  await dialog.getByLabel('Current revision cycle').fill('3');await save();
  await quant.getByText('Cycles 2–3',{exact:true}).waitFor();
  await more.click();
  await note.getByRole('region',{name:'Revision cycles'}).waitFor();
  await note.getByRole('button',{name:'Back to revision tracker'}).click();
  await note.getByRole('heading',{name:'Revision tracker'}).waitFor();
  await page.evaluate(()=>window.loadBoard());
  await quant.getByText('Cycles 2–3',{exact:true}).waitFor();
  await ethics.getByText('Cycle 2',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false);
  assert.equal(await note.getByRole('region',{name:'Revision cycles'}).count(),0);
  assert.deepEqual(await page.evaluate(()=>window.errors),[]);
  await page.screenshot({path:'/tmp/study-glance-'+width+'.png'});
  await page.close();console.log(width+'px: default glance, subject only, independent topics, mixed cycles, edit/undo, collapse, advanced round-trip and reload.');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
