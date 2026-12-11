// Confirmed club notices stay separate from the educator's own match and report records.
document.addEventListener('DOMContentLoaded',()=>{
 let entries=[],request=0,pending=null;
 const dialog=el('dialog','report-panel');
 const heading=el('h2','');
 heading.id='agenda-direction-title';
 dialog.setAttribute('aria-labelledby',heading.id);
 const content=el('div',''),close=el('button','export','Fermer');
 close.type='button';close.onclick=()=>dialog.close();
 dialog.append(heading,content,close);
 document.body.append(dialog);

 function open(entry){
  const f=entry.fields,meeting=entry.kind==='meeting';
  heading.textContent=meeting?'Convocation · '+f.title:'Consignes de match · '+f.title;
  const lines=[agendaCalendarDateLabel(f.date)+' · '+f.time+' · '+f.location];
  if(entry.author)lines.push('Publié par '+entry.author);
  if(!meeting){
   const details=f.side==='away'?[['Voitures nécessaires',f.cars],['Minibus disponibles',f.buses]]:[['Vestiaire de notre équipe',f.ours],['Vestiaire adverse',f.visitor]];
   for(const [label,value] of details)if(value)lines.push(label+' — '+value);
  }
  if(f.note)lines.push((meeting?'Ordre du jour':'Consigne')+' — '+f.note);
  content.replaceChildren(...lines.map(text=>el('p','',text)));
  if(!dialog.open)dialog.showModal();
 }
 const original=agendaCalendarEvents;
 agendaCalendarEvents=function(){
  const existing=original();
  const notices=entries.filter(entry=>agendaCalendarMatches(entry.fields.date,'',activeCoach.name)).map(entry=>({
   id:'direction:'+entry.id,kind:'direction',label:entry.kind==='meeting'?'Réunion':'Consignes de match',
   title:entry.fields.title,date:entry.fields.date,time:entry.fields.time,location:entry.fields.location,open:()=>open(entry)
  }));
  return [...existing,...notices].sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99'));
 };
 async function refresh(){
  if(!clubNetworkBound()||clubNetworkConfig.trial||pending)return;
  const id=++request,generation=clubNetworkGeneration;
  pending=id;
  try{
   const result=await clubNetworkRequest('/rest/v1/rpc/cruza_agenda_inbox',{method:'POST',body:{}});
   if(id!==request||generation!==clubNetworkGeneration||!clubNetworkBound())return;
   const next=Array.isArray(result)?result.filter(e=>e&&['match','meeting'].includes(e.kind)&&e.fields&&trainingDateValid(e.fields.date)):[];
   if(JSON.stringify(next)!==JSON.stringify(entries)){
    entries=next;
    if(document.body.classList.contains('coach-agenda-mode'))renderCoachAgenda();
   }
  }catch{/* Retry when the educator next opens or returns to their agenda. */}
  finally{if(pending===id)pending=null;}
 }
 const clear=clubNetworkClear;
 clubNetworkClear=function(...args){
  request++;pending=null;entries=[];
  if(dialog.open)dialog.close();
  const result=clear.apply(this,args);
  if(document.body.classList.contains('coach-agenda-mode'))renderCoachAgenda();
  return result;
 };
 document.addEventListener('club-session-ready',refresh);
 $('view-coach-agenda')?.addEventListener('click',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 setInterval(()=>{if(!document.hidden&&document.body.classList.contains('coach-agenda-mode'))refresh()},60000);
 refresh();
});
