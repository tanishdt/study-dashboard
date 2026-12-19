const lang='study-planner-dashboard';
const planId=body=>/^\s*plan:\s*([\w-]{1,80})\s*$/m.exec(body)?.[1]??'';
function block(key,name){
 const clean=JSON.stringify(name).replaceAll('`','\\u0060');
 return '```'+lang+'\nplan: '+key+'\nexam: '+clean+'\n```';
}
function fences(text){
 let current=null, at=0, all=[];
 for(const line of text.match(/[^\n]*\n|[^\n]+$/g)??[]){
  const raw=line.replace(/\r?\n$/,'');
  const m=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(raw);
  if(m&&!current)current={from:at,bodyFrom:at+line.length,mark:m[1][0],len:m[1].length,dashboard:m[2].trim()===lang};
  else if(m&&current&&m[1][0]===current.mark&&m[1].length>=current.len&&!m[2].trim()){
   if(current.dashboard){
    const body=text.slice(current.bodyFrom,at);
    all.push({from:current.from,to:at+raw.length,body,key:planId(body),blank:!body.trim()});
   }
   current=null;
  }
  at+=line.length;
 }
 return {all,unclosed:!!current};
}
function nextEdit(text,key,name,{relink=false,bound=''}={}){
 const {all,unclosed}=fences(text), value=block(key,name).replaceAll('\n',text.includes('\r\n')?'\r\n':'\n');
 const eol=text.includes('\r\n')?'\r\n':'\n';
 if(unclosed||all.length>1)return null;
 if(all.length===1){
  if(!relink&&(!all[0].blank||bound))return null;
  return {from:all[0].from,to:all[0].to,value};
 }
 return {from:text.length,to:text.length,value:(text.length?(text.endsWith(eol)?eol:eol+eol):'')+value+eol};
}
function nameStem(value){
 return value.replace(/[<>:"/\\|?*\u0000-\u001F\u007F]/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,90).trim()||'Exam';
}
module.exports={block,planId,fences,nextEdit,nameStem};
