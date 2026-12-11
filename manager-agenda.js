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
 field('fixture').onchange=()=>{applyFixture();toggleFields()};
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
  toggleFields();dialog.showModal();
 }
 $('coord-match').onclick=()=>open('match');
 $('coord-meeting').onclick=()=>open('meeting');
 $('coord-close').onclick=$('coord-cancel').onclick=()=>dialog.close();
 $('coord-all').onclick=()=>{
  const inputs=recipientInputs(),all=inputs.every(input=>input.checked);
  for(const input of inputs)input.checked=!all;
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
  $('coord-inbox').replaceChildren(...(mine.length?mine.map(e=>card(e,false)):[line('p','Aucun événement ajouté à cet agenda de démo.')]));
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
  void save({type,fields,recipients});
 };
 function syncPanel(){
  const context=window.cruzaManager.context();
  if(context?.tab!=='coordination')return;
  if(demo)render();else if(!loaded)void load();
 }
 document.addEventListener('manager-updated',syncPanel);
 document.addEventListener('manager-reset',()=>{
  if(demo)return;
  generation++;loaded=false;entries=[];people=[];render();
  if(dialog.open)dialog.close();
 });
 if(demo)document.querySelector('nav [data-tab="coordination"]').click();
 else syncPanel();
})();
