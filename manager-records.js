// Le mode démo reste en mémoire. Les fiches de suivi sont demandées uniquement à l’ouverture.
(() => {
 'use strict';
 const api=window.cruzaManager, $=id=>document.getElementById(id);
 const dialog=$('record-dialog'),body=$('record-body'),project=$('project-panel');
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
 const action=(title,fn,cls='button')=>{const b=el('button',title,cls);b.type='button';b.onclick=fn;return b};
 const specs={
  project:['Projet du club',['vision','Vision et valeurs'],['structure','Organisation des équipes'],['play','Principes de jeu'],['training','Repères pour les séances'],['goals','Objectifs de la saison']],
  training:['Modèle de séance',['title','Nom de la séance','text'],['category','Catégorie et durée','text'],['goal','Objectif'],['setup','Espace et matériel'],['steps','Déroulement et variantes']],
  animation:['Animation',['title','Nom du mouvement','text'],['category','Catégorie','text'],['goal','Intention de jeu'],['start','Situation de départ'],['steps','Déplacements et consignes']],
  profile:['Fiche éducateur',['role','Fonction et équipes','text'],['since','Au club depuis','date'],['qualification','Diplômes et formations'],['goals','Souhaits d’évolution']],
  review:['Entretien',['date','Date de l’entretien','date'],['feedback','Retour de l’éducateur'],['pitch','Objectifs sur le terrain'],['off','Objectifs hors terrain'],['follow','Actions convenues et bilan'],['next','Prochain point','date']]
 };
 const demoRows=[
  {id:'p',kind:'project',payload:{vision:'Former des joueurs autonomes et solidaires, de l’école de foot aux seniors.',structure:'Un référent par catégorie et un temps de partage mensuel.',play:'À la récupération, chercher une solution vers l’avant et offrir deux appuis au porteur.',training:'Partir du jeu, questionner les joueurs, puis rejouer.',goals:'Construire les sorties de balle sous pression.'}},
  {id:'t',kind:'training',payload:{title:'Sortir du pressing',category:'U15 · 75 min',goal:'Trouver le joueur libre',setup:'Deux zones de 20 × 25 m',steps:'Conservation en 4 contre 2 puis jeu à thème.'}},
  {id:'a',kind:'animation',payload:{title:'Dédoublement côté droit',category:'U17',goal:'Créer un deux contre un',steps:'L’ailier fixe et libère le couloir.'}}
 ];
 let generation=0,loaded=false,busy=false;
 const director=()=>api.context()?.access.role==='director';
 function show(title){
  $('record-title').textContent=title;body.replaceChildren();
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
 }
 $('record-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{generation++;body.replaceChildren()};
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 function drawPitch(parent,values,editable){
  const pitch=el('div','','pitch');
  pitch.setAttribute('aria-label','Terrain en paysage');
  const positions=Array.isArray(values.moves)?structuredClone(values.moves):[[18,50,42,52],[41,19,76,19],[48,42,58,32],[56,64,76,49],[53,26,60,35],[67,52,68,35]];
  let end=false;
  const start=action('Départ',()=>frame(false)),finish=action('Arrivée',()=>frame(true));
  const play=action('▶ Lire le mouvement',()=>{
   frame(false);
   players.forEach((p,i)=>{
    const [x,y,a,b]=positions[i];
    p.animate([{left:x+'%',top:y+'%'},{left:a+'%',top:b+'%'}],{duration:1800,easing:'ease-in-out',fill:'forwards'});
   });
  },'button primary');
  function frame(next){
   end=next;
   start.classList.toggle('primary',!end);finish.classList.toggle('primary',end);
   players.forEach((p,i)=>{p.getAnimations().forEach(a=>a.cancel());p.style.left=positions[i][end?2:0]+'%';p.style.top=positions[i][end?3:1]+'%'});
  }
  const players=positions.map((point,i)=>{
   const p=el('span',String(i+1));pitch.append(p);
   if(editable){
    p.onpointerdown=e=>{frame(end);p.setPointerCapture(e.pointerId)};
    p.onpointermove=e=>{
     if(!p.hasPointerCapture(e.pointerId))return;
     const r=pitch.getBoundingClientRect(),at=end?2:0;
     point[at]=Math.min(96,Math.max(4,(e.clientX-r.left)*100/r.width));
     point[at+1]=Math.min(92,Math.max(8,(e.clientY-r.top)*100/r.height));frame(end);
    };
   }
   return p;
  });
  const bar=el('div','','coord-actions');bar.append(start,finish,play);
  if(editable)parent.append(el('p','Déplace les joueurs au départ, puis choisis « Arrivée » et place-les à nouveau.'));
  parent.append(pitch,bar);frame(false);return positions;
 }
 function details(where,row){
  const [title,...fields]=specs[row.kind];
  if(row.kind==='animation')drawPitch(where,row.payload,false);
  for(const [key,label] of fields){
   if(!row.payload[key])continue;
   const box=el('div','','record-part');box.append(el('h3',label),el('p',row.payload[key]));where.append(box);
  }
 }
 async function save(row,payload,remove=false){
  if(busy||!director())return;
  const error=$('save-error'),ctx=api.context();
  busy=true;$('record-close').disabled=true;
  body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   if(ctx.demo){
    const index=demoRows.indexOf(row);
    if(remove)demoRows.splice(index,1);
    else if(index>=0)row.payload=payload;
    else demoRows.unshift({...row,id:crypto.randomUUID(),payload});
   }else await api.request('cruza_manager_save',{p_id:row.id||null,p_kind:row.kind,p_coach:row.coach||null,p_revision:row.revision||null,p_payload:payload,p_remove:remove});
   if(ctx.key!==api.context()?.key)return;
   if(row.coach)await staff(ctx.educators.find(c=>c.id===row.coach));
   else{dialog.close();await loadProject()}
  }catch(e){if(error)error.textContent=e.message}
  finally{busy=false;$('record-close').disabled=false;body.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 function edit(row){
  const [title,...fields]=specs[row.kind],values=row.payload||{};
  show(title);
  const form=el('form'),note=el('p',row.coach?'Confidentiel · Réservé à la direction du club.':'Visible par les éducateurs du club dès la publication.','hint');
  form.append(note);
  let moves;
  if(row.kind==='animation')moves=drawPitch(form,values,true);
  for(const [key,label,type] of fields){
   const item=el('label',label,'coord-field'),input=el(type?'input':'textarea');
   if(type)input.type=type;else input.rows=3;
   input.name=key;input.maxLength=type?130:2400;
   input.required=key===fields[0][0];input.value=values[key]||'';item.append(input);form.append(item);
  }
  const error=el('p');error.id='save-error';error.setAttribute('role','alert');
  const bar=el('div','','coord-actions'),submit=el('button',row.coach?'Enregistrer':'Publier pour le club','button primary');
  bar.append(submit);
  if(row.id)bar.append(action('Supprimer',()=>{if(confirm('Supprimer définitivement cette fiche ?'))save(row,{},true)},'button deny'));
  form.append(error,bar);body.append(form);
  form.onsubmit=e=>{
   e.preventDefault();const payload=Object.fromEntries(new FormData(form));
   if(!payload[fields[0][0]].trim()){error.textContent='Renseignez le premier champ.';return}
   if(moves)payload.moves=moves;
   save(row,payload);
  };
 }
 function view(row){
  show(row.payload.title||specs[row.kind][0]);details(body,row);
  if(director())body.append(action('Modifier',()=>edit(row),'button primary'));
 }
 async function staff(coach){
  if(!director()||!coach)return;
  const run=++generation;
  show(coach.name);body.append(el('p','Chargement…'));
  try{
   const records=api.context().demo?demoRows.filter(r=>r.coach===coach.id):await api.request('cruza_manager_staff',{p_coach:coach.id});
   if(run!==generation||!dialog.open)return;
   const profile=records.find(r=>r.kind==='profile'),reviews=records.filter(r=>r.kind==='review').sort((a,b)=>b.payload.date.localeCompare(a.payload.date));
   body.replaceChildren(el('p','Suivi individuel · Réservé à la direction du club.','hint'));
   if(profile)details(body,profile);
   const actions=el('div','','coord-actions');
   actions.append(action(profile?'Modifier la fiche':'Compléter la fiche',()=>edit(profile||{kind:'profile',coach:coach.id})),action('+ Entretien',()=>edit({kind:'review',coach:coach.id}),'button primary'));
   body.append(actions,el('h3','Entretiens'));
   if(!reviews.length)body.append(el('p','Aucun entretien enregistré.'));
   for(const r of reviews)body.append(action(r.payload.date.split('-').reverse().join('/')+' · '+(r.payload.follow||'Voir le compte rendu'),()=>view(r),'record-link'));
  }catch(e){if(run===generation)body.replaceChildren(el('p',e.message))}
 }
 async function loadProject(){
  const ctx=api.context(),run=ctx.key;
  loaded=true;project.replaceChildren(el('p','Chargement du projet…'));
  try{
   const rows=ctx.demo?demoRows.filter(r=>!r.coach):await api.request('cruza_manager_project');
   if(run!==api.context()?.key)return;
   const main=rows.find(r=>r.kind==='project'),panel=el('section','','card'),library=el('section','','card'),actions=el('div','','coord-actions');
   panel.append(el('h2','Notre identité de jeu'));
   if(main)details(panel,main);
   else panel.append(el('p','Le projet du club reste à compléter.','hint'));
   if(director())actions.append(action(main?'Modifier le projet':'Rédiger le projet',()=>edit(main||{kind:'project'}),'button primary'));
   if(!ctx.demo)actions.append(action('Copier le lien éducateurs',async e=>{
    const url=new URL('manager.html?view=project',location.href).href,button=e.currentTarget;
    try{await navigator.clipboard.writeText(url);button.textContent='Lien copié'}catch{prompt('Lien du projet réservé aux membres connectés',url)}
   }));
   panel.append(actions);
   library.append(el('h2','Modèles du club'),el('p','Séances et animations à reprendre avec les équipes.','hint'));
   if(director()){
    const bar=el('div','','coord-actions');
    bar.append(action('+ Séance',()=>edit({kind:'training'})),action('+ Animation',()=>edit({kind:'animation'})));library.append(bar);
   }
   for(const r of rows.filter(r=>['training','animation'].includes(r.kind))){
    const link=action('',()=>view(r),'record-link');
    link.append(el('small',r.kind==='animation'?'Animation':'Séance'),el('b',r.payload.title),el('span',r.payload.category||''));library.append(link);
   }
   project.replaceChildren(panel,library);
  }catch(e){if(run===api.context()?.key)project.replaceChildren(el('p',e.message),action('Réessayer',loadProject))}
 }
 $('history').onclick=async()=>{
  if(!director())return;
  const run=++generation;show('Historique des affiliations');
  body.append(el('p','Chargement…'));
  try{
   const rows=await api.history();if(run!==generation)return;
   body.replaceChildren(el('p',rows.length?'Dernières décisions du club':'Aucune décision enregistrée.'));
   for(const r of rows)body.append(el('p',r.name+' · '+(r.status==='approved'?'Acceptée':'Refusée')+' · '+new Date(r.decided_at).toLocaleDateString('fr-FR'),'record-part'));
  }catch(e){if(run===generation)body.replaceChildren(el('p',e.message))}
 };
 function sync(){if(!loaded&&api.context()?.tab==='project')loadProject()}
 document.addEventListener('manager-coach',e=>staff(e.detail));
 document.addEventListener('manager-updated',sync);
 document.addEventListener('manager-reset',()=>{generation++;loaded=false;project.replaceChildren();if(dialog.open)dialog.close()});
 sync();
})();
