(() => {
 const $=id=>document.getElementById(id);
 const dialog=$('coord-dialog'),form=$('coord-form'),coach=$('coord-coach');
 const demo=new URLSearchParams(location.search).get('demo')==='1';
 const fixtures=demo?[
  {id:'home',title:'U17 · Club Horizon – FC des Rives',date:'2026-12-13',time:'15:00',location:'Stade du Parc',side:'home',coach:'c1'},
  {id:'away',title:'U15 · US du Bocage – Club Horizon',date:'2026-12-13',time:'13:00',location:'Stade du Bocage',side:'away',coach:'c2'}
 ]:clubFixtureSchedules.flatMap(schedule=>schedule.fixtures.filter(f=>!f.score&&f.status!=='cancelled'&&f.date&&f.time).map(f=>({
  id:schedule.id+'-'+(f.id||f.round),title:schedule.category+' · '+f.home+' – '+f.away,
  date:f.date,time:f.time,location:f.location||'',side:f.home===schedule.team?'home':'away',coachName:schedule.ownerCoachName
 }))).sort((a,b)=>a.date.localeCompare(b.date));
 let entries=[],people=[],type,editing,busy=false,generation=0,loaded=false;
 const field=name=>form.elements.namedItem(name);
 const coaches=()=>demo?(window.cruzaManager.context()?.educators||[]):people;
 function line(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
 function localDate(date,time){
  const label=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00Z'));
  return label+' · '+time;
 }
 if(!demo||!fixtures.length)field('fixture').add(new Option('Renseigner le match manuellement',''));
 for(const fixture of fixtures)field('fixture').add(new Option(fixture.title+' · '+localDate(fixture.date,fixture.time),fixture.id));
 if(demo)form.querySelector('[type=submit]').textContent='Publier dans l’aperçu';
 const currentFixture=()=>fixtures.find(f=>f.id===field('fixture').value);
 const recipientInputs=()=>[...$('coord-recipients').querySelectorAll('input')];
 function toggleFields(){
  const match=type==='match',away=field('side').value==='away';
  $('coord-fixture').hidden=!match;$('coord-home').hidden=away;$('coord-away').hidden=!away;
  for(const name of ['title','date','time','location'])field(name).required=true;
  $('coord-note-label').querySelector('span').textContent=match?'Consigne complémentaire':'Ordre du jour';
 }
 function applyFixture(){
  const fixture=currentFixture();
  if(!fixture)return;
  for(const key of ['title','date','time','location','side'])field(key).value=fixture[key]||'';
  if(!editing)recipientInputs().forEach(input=>{input.checked=input.value===fixture.coach||coaches().some(p=>p.id===input.value&&p.name===fixture.coachName)});
 }
 field('fixture').onchange=()=>{applyFixture();toggleFields();checkOverlap()};
 field('side').onchange=toggleFields;
 function open(next,entry){
  if(!demo&&!loaded){$('coord-feedback').textContent='Chargement des éducateurs. Réessayez dans un instant.';return;}
  type=next;editing=entry;form.reset();$('coord-error').textContent='';
  $('coord-title').textContent=next==='match'?'Consignes de match':'Convocation à une réunion';
  if(entry)for(const [key,value] of Object.entries(entry.fields))if(field(key))field(key).value=value;
  $('coord-recipients').replaceChildren(...coaches().map(person=>{
   const label=line('label',''),input=document.createElement('input');
   input.type='checkbox';input.value=person.id;
   input.checked=entry?entry.recipients.includes(person.id):type==='match'&&person.id===currentFixture()?.coach;
   label.append(input,document.createTextNode(person.name));return label;
  }));
  if(next==='match'&&!entry)applyFixture();
  toggleFields();checkOverlap();dialog.showModal();
 }
 $('coord-match').onclick=()=>open('match');
 $('coord-meeting').onclick=()=>open('meeting');
 $('coord-close').onclick=$('coord-cancel').onclick=()=>dialog.close();
 $('coord-all').onclick=()=>{
  const inputs=recipientInputs(),all=inputs.every(input=>input.checked);
  for(const input of inputs)input.checked=!all;checkOverlap();
 };
 function card(entry,editable){
  const {fields,type,recipients}=entry,head=fields;
  const article=line('article','');article.className='coord-entry '+type;
  article.append(line('small',type==='match'?(head.side==='away'?'Match à l’extérieur':'Match à domicile'):'Réunion · Convocation de la direction'),line('strong',head.title),line('p',localDate(head.date,head.time)+' · '+head.location));
  if(type==='match'){
   const pairs=head.side==='away'?[['Voitures nécessaires',fields.cars],['Minibus disponibles',fields.buses]]:[['Vestiaire de notre équipe',fields.ours],['Vestiaire adverse',fields.visitor]];
   for(const [label,value] of pairs)if(value)article.append(line('p',label+' — '+value));
  }
  if(fields.note)article.append(line('p',(type==='match'?'Consigne':'Ordre du jour')+' — '+fields.note));
  if(editable){
   article.append(line('small','Destinataires · '+coaches().filter(c=>recipients.includes(c.id)).map(c=>c.name).join(', ')));
   const actions=line('div','');actions.className='coord-actions';
   const edit=line('button','Modifier'),remove=line('button','Retirer');edit.className=remove.className='text-button';
   edit.onclick=()=>open(type,entry);
   remove.onclick=()=>{if(confirm('Retirer cet événement des agendas des destinataires ?'))void save(entry,true);};
   actions.append(edit,remove);article.append(actions);
  }
  return article;
 }
 function render(){
  const people=coaches(),selected=coach.value;
  coach.replaceChildren(...people.map(person=>new Option(person.name,person.id)));
  if(people.some(p=>p.id===selected))coach.value=selected;
  const mine=entries.filter(entry=>entry.recipients.includes(coach.value));
  $('coord-list').replaceChildren(...(entries.length?entries.map(e=>card(e,true)):[line('p','Aucune organisation publiée pour le moment.')]));
  $('coord-inbox').replaceChildren(...(mine.length?mine.map(e=>card(e,false)):[line('p','Aucun événement publié pour cet éducateur.')]));
 }
 coach.onchange=render;
 async function load(){
  const request=++generation;
  try{
   const result=await window.cruzaManager.request('cruza_agenda_coordination');
   if(request!==generation)return;
   entries=result.entries.map(entry=>({...entry,type:entry.kind}));
   people=result.educators;loaded=true;render();return true;
  }catch(error){if(request===generation)$('coord-feedback').textContent=error.message;return false;}
 }
 async function save(entry,remove=false){
  if(busy)return;
  busy=true;
  const submit=form.querySelector('[type=submit]');
  submit.disabled=true;
  let refreshed=true;
  try{
   if(demo){
    const original=remove?entry:editing;
    if(remove)entries.splice(entries.indexOf(original),1);
    else if(original)entries[entries.indexOf(original)]=entry;
    else entries.unshift(entry);
   }else{
    await window.cruzaManager.request('cruza_agenda_write',{
     p_id:entry.id||(!remove&&editing?.id)||null,p_revision:entry.revision||(!remove&&editing?.revision)||null,
     p_kind:entry.type,p_fields:entry.fields,p_recipients:entry.recipients,p_remove:remove
    });
    refreshed=await load();
   }
   if(dialog.open)dialog.close();
   if(!remove)selectedDay=entry.fields.date;
   syncPeople();
   if(!remove)coach.value=entry.recipients[0];
   render();
   if(!refreshed){$('coord-feedback').textContent='Mise à jour enregistrée. Cliquez sur Actualiser pour recharger la liste.';return;}
   $('coord-feedback').textContent=remove?'Événement retiré des agendas.':(demo?'Publication simulée':'Événement publié')+' dans '+entry.recipients.length+' agenda'+(entry.recipients.length>1?'s':'')+'.';
  }catch(error){(dialog.open?$('coord-error'):$('coord-feedback')).textContent=error.message;}
  finally{busy=false;submit.disabled=false;}
 }
 form.onsubmit=event=>{
  event.preventDefault();
  const recipients=recipientInputs().filter(input=>input.checked).map(input=>input.value);
  const names=['title','date','time','location','note'];
  if(type==='match')names.push('fixture','side',...(field('side').value==='away'?['cars','buses']:['ours','visitor']));
  const fields=Object.fromEntries(names.map(name=>[name,field(name).value.trim()]));
  if(!recipients.length){$('coord-error').textContent='Sélectionnez au moins un éducateur.';return}
  if(!fields.title||!fields.location){$('coord-error').textContent='Renseignez le titre et le lieu.';return}
  if(type==='match'&&![fields.ours,fields.visitor,fields.cars,fields.buses,fields.note].some(Boolean)){
   $('coord-error').textContent='Ajoutez au moins une consigne sur ce match.';return;
  }
  checkOverlap();
  if(!$('overlap').hidden&&!confirm($('overlap').innerText+'\nPublier quand même ?'))return;
  void save({type,fields,recipients});
 };
 const dayKey=d=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
 const shift=(key,n)=>{const d=new Date(key+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const today=()=>dayKey(new Date());
 let selectedDay=today(),trainings=[],loading=false,warning='';
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
 const events=()=>[...entries,...trainings].sort((a,b)=>(a.fields.time||'').localeCompare(b.fields.time||''));
 const during=e=>Math.min(1440,Math.max(1,parseInt(e.fields.duration)||60));
 const names=ids=>coaches().filter(c=>ids.includes(c.id)).map(c=>c.name).join(', ');
 const owner=$('week-owner');
 const dayLabel=(key,opts)=>new Date(key+'T12:00Z').toLocaleDateString('fr-FR',{...opts,timeZone:'UTC'});
 function eventButton(e){
  const b=line('button',''),info=line('span',''),f=e.fields;
  b.className='entry';b.dataset.type=e.type;
  info.append(line('b',f.title),line('small',f.location||names(e.recipients)));
  b.append(line('span',f.time||'—'),info,line('span','›'));
  b.onclick=()=>{
   if(e.type==='training'){owner.value=e.recipients[0];$('go-agenda').click();calendar()}
   else open(e.type,e);
  };
  return b;
 }
 function calendar(){
  const start=shift(selectedDay,-((new Date(selectedDay+'T12:00Z').getUTCDay()+6)%7));
  const short={day:'numeric',month:'short'};
  $('month').textContent=dayLabel(selectedDay,{month:'long',year:'numeric'});
  $('week-caption').textContent=dayLabel(start,short)+' – '+dayLabel(shift(start,6),{...short,year:'numeric'});
  const dates=$('dates'),days=$('week-days'),agenda=$('upcomingOverview');
  dates.replaceChildren();days.replaceChildren();agenda.replaceChildren();
  const items=events();
  for(let i=0;i<7;i++){
   const key=shift(start,i),active=key===selectedDay;
   const label=dayLabel(key,{weekday:'short'}).replace('.',''),number=String(Number(key.slice(-2)));
   const b=line('button',''),col=line('div',''),head=line('button',label+' '+number+'  +');
   b.append(line('small',label),line('b',number));b.setAttribute('aria-pressed',active);
   b.onclick=()=>{selectedDay=key;calendar()};dates.append(b);
   head.title='Ajouter une réunion';head.onclick=()=>scheduleMeeting(key);
   col.append(head);days.append(col);if(key===today())col.className='current';
   for(const e of items.filter(e=>e.fields.date===key)){
    if(active)agenda.append(eventButton(e));
    if(owner.value&&!e.recipients.includes(owner.value))continue;
    const block=line(e.type==='training'?'div':'button','');block.className='slot '+e.type;
    block.append(line('small',e.fields.time||'Horaire libre'),line('b',e.fields.title),line('small',names(e.recipients)));
    if(e.type!=='training')block.onclick=()=>open(e.type,e);
    col.append(block);
   }
  }
  if(!agenda.children.length)agenda.append(line('p',warning||'Aucun événement partagé ce jour.'));
  $('week-hint').textContent=warning||'Séances partagées et événements du club. Sélectionnez un jour pour ajouter une réunion.';
 }
 function scheduleMeeting(day){
  if(!loaded&&!demo){$('upcomingOverview').textContent=warning||'Chargement des agendas…';return;}
  selectedDay=day;calendar();open('meeting');field('date').value=day;
  if(owner.value)recipientInputs().forEach(b=>b.checked=b.value===owner.value);
  checkOverlap();
 }
 function checkOverlap(){
  const box=$('overlap'),time=field('time').value,date=field('date').value;
  const ids=recipientInputs().filter(i=>i.checked).map(i=>i.value);
  box.replaceChildren();box.hidden=true;
  if(!time||!date||!ids.length)return;
  const at=minutes(time);
  for(const e of events()){
   if(e===editing||e.fields.date!==date||!e.fields.time)continue;
   const from=minutes(e.fields.time),common=e.recipients.filter(id=>ids.includes(id));
   if(!common.length||at>=from+during(e)||at+60<=from)continue;
   if(box.hidden)box.append(line('b','Créneau déjà pris'));
   box.hidden=false;
   box.append(line('p',names(common)+' · '+e.fields.time+' · '+e.fields.title));
  }
  if(!box.hidden)box.append(line('small','Vérification sur les agendas partagés. Durée estimée à 1 h si elle est inconnue.'));
 }
 form.addEventListener('input',checkOverlap);
 $('overviewEvent').onclick=()=>scheduleMeeting(selectedDay);
 $('this-week').onclick=()=>{selectedDay=today();calendar()};
 for(const id of ['prev-week','next-week','back','forward'])$(id).onclick=()=>{selectedDay=shift(selectedDay,['prev-week','back'].includes(id)?-7:7);calendar()};
 owner.onchange=calendar;
 function syncPeople(){
  const previous=owner.value;
  owner.replaceChildren(new Option('Tous les éducateurs',''),...coaches().map(c=>new Option(c.name,c.id)));
  if(coaches().some(c=>c.id===previous))owner.value=previous;
  calendar();
 }
 function syncPanel(){
  const context=window.cruzaManager.context();
  if(!context?.canPublish||!['overview','coordination'].includes(context.tab))return;
  if(demo){
   if(!loaded){
    entries=[{type:'meeting',fields:{title:'Réunion technique',date:today(),time:'19:30',location:'Club-house'},recipients:['c1','c2']}];
    trainings=[['Atelier de finition','16:00','U13 · Terrain 1','c4'],['Jeu de position','17:30','U15 · Terrain 2','c2']].map(([title,time,location,id])=>({type:'training',recipients:[id],fields:{title,time,location,date:today()}}));
    loaded=true;
   }
   render();syncPeople();
  }else if(!loaded&&!loading){
   loading=true;warning='Chargement des agendas…';calendar();
   const key=context.key;
   load().then(async ok=>{
    if(key!==window.cruzaManager.context()?.key)return;
    loading=false;
    if(!ok){$('overviewEvent').disabled=true;warning='Agenda indisponible. Actualisez pour réessayer.';calendar();return}
    warning='';$('overviewEvent').disabled=false;
    if(context.access.role!=='agenda'){
     try{
      const rows=await window.cruzaManager.request('cruza_manager_schedule');
      if(key!==window.cruzaManager.context()?.key)return;
      trainings=rows.map(r=>({type:'training',recipients:[r.coach],fields:{...r,location:r.category}}));
     }catch{if(key===window.cruzaManager.context()?.key)warning='Séances indisponibles. Seuls les événements du club sont affichés.'}
    }
    syncPeople();
   });
  }
 }
 document.addEventListener('manager-updated',syncPanel);
 document.addEventListener('manager-reset',()=>{
  if(demo)return;
  generation++;loaded=false;loading=false;trainings=[];warning='';$('coord-feedback').textContent='';entries=[];people=[];render();syncPeople();
  if(dialog.open)dialog.close();
  form.reset();$('coord-recipients').replaceChildren();$('overlap').replaceChildren();
 });
 syncPanel();
})();
