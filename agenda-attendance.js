function agendaSessionMatches(session){const week=$('coach-agenda-week')?.value,category=$('coach-agenda-category')?.value,author=$('coach-agenda-author')?.value;return (!week||session.date>=trainingWeekStart(week)&&session.date<=planningAddDays(trainingWeekStart(week),6))&&(!category||session.category===category)&&(!author||(session.coach||activeCoach.name)===author);}
function trainingAttendanceCounts(rows){const selected=rows.filter(r=>r.included),present=selected.filter(r=>r.status==='present');return {players:present.length,keepers:present.filter(r=>r.keeper).length,absent:selected.filter(r=>['absent','injured','other'].includes(r.status)).length,unknown:selected.filter(r=>r.status==='uncertain').length};}
function trainingStoreAttendance(rows,source,validate=false){
 const record={version:1,source,date:currentTraining.date,time:currentTraining.time,validatedAt:validate?new Date().toISOString():'',rows:structuredClone(rows)};if(!trainingAttendanceValid(record)){notify('Vérifiez les réponses et les noms des participants.');return false;}
 const count=trainingAttendanceCounts(rows),present=rows.filter(r=>r.included&&r.status==='present'),normal=s=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
 if(validate&&(count.players<2||count.players>80||count.keepers>Math.min(12,count.players-2)||present.some(r=>normal(r.name).length<2)||new Set(present.map(r=>normal(r.name))).size!==present.length)){notify('Vérifiez les présents : noms distincts, au moins deux joueurs de champ, 80 joueurs et 12 gardiens maximum.');return false;}
 const before=currentTraining;
 let next=structuredClone(before);
 next.attendance=record;
 if(validate){
  next.players=count.players;
  next.keepers=count.keepers;
  next.coach=activeCoach.name;
  try { if(typeof trainingAgendaPrepareSave==='function')next=trainingAgendaPrepareSave(next); }
  catch(error){notify(error.message);return false;}
 }
 currentTraining=next;
 if(!saveTrainingDraft()){currentTraining=before;notify('Les présences n’ont pas pu être enregistrées.');return false;}
 if(validate){
  const library=[structuredClone(next),...trainingLibrary.filter(session=>session.id!==next.id)];
  try { coachStorageSet('vestiaire-training-library',JSON.stringify(library)); }
  catch(error){
   currentTraining=before;
   saveTrainingDraft();
   notify('Le pointage n’a pas pu être enregistré dans les séances. Réessayez.');
   return false;
  }
  trainingLibrary=library;
  renderTrainingLibrary();
  renderCoachAgenda();
  if(typeof playerStatsRefresh==='function')playerStatsRefresh();
  document.dispatchEvent(new Event('training-library-updated'));
  document.dispatchEvent(new CustomEvent('attendance-saved',{detail:{latest:{date:next.date,time:next.time}}}));
 }
 syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();return true;
}
function trainingApplyAttendance(rows,source='manual'){return trainingStoreAttendance(rows,source,true);}
function renderAttendanceSummary(){const root=$('training-attendance-summary');if(!root)return;const a=currentTraining.attendance;if(!a){root.textContent='Aucune présence validée pour ce rendez-vous.';return;}const c=trainingAttendanceCounts(a.rows),valid=!!a.validatedAt&&a.date===currentTraining.date&&a.time===currentTraining.time;root.textContent=c.players+' présents · '+c.absent+' absents · '+c.unknown+' sans réponse / à confirmer · '+(valid?(a.validationScope==='individual'?'pointage individuel enregistré':'effectif validé'):'à revalider pour ce rendez-vous');}
function trainingOpenAttendance(){
 if($('training-attendance-dialog')?.open||!applyTrainingForm())return;
 const identity=JSON.stringify([activeCoach.id,currentTraining.id,currentTraining.date,currentTraining.time]),old=currentTraining.attendance,matching=old?.date===currentTraining.date&&old?.time===currentTraining.time;
 let rows=old?structuredClone(old.rows).map(r=>({...r,status:matching?r.status:'uncertain'})):squadPlayers().map(p=>({id:p.id,name:p.name,status:'uncertain',keeper:squadPlayerPositions(p).some(x=>/gardien|keeper/i.test(x)),included:true}));
 let savedRows=JSON.stringify(rows);const mayClose=()=>JSON.stringify(rows)===savedRows||confirm('Fermer sans enregistrer les réponses modifiées ?');
 const dialog=el('dialog','completion-dialog');dialog.id='training-attendance-dialog';dialog.setAttribute('aria-label','Présences de la séance');const head=el('div','section-heading'),close=el('button','export','Fermer');close.type='button';close.onclick=()=>{if(mayClose())dialog.close();};head.append(el('h2','','Présences de la séance'),close);dialog.append(head,el('p','hint',currentTraining.date+' à '+currentTraining.time+' · Sans réponse ne signifie pas absent. Enregistrer les réponses conserve la liste ; seul « Valider l’effectif » adapte le groupe.'));
 const totals=el('p','completion-status'),list=el('div'),actions=el('div','report-actions'),name=el('input'),add=el('button','export','Ajouter un joueur'),confirmLabel=el('label','report-field'),confirmed=el('input'),save=el('button','export','Enregistrer les réponses'),apply=el('button','primary','Valider l’effectif'),status=el('p','hint');totals.setAttribute('role','status');name.placeholder='Prénom et nom';name.maxLength=100;name.setAttribute('aria-label','Nom du joueur à ajouter');add.type=save.type=apply.type='button';confirmed.type='checkbox';confirmed.id='training-attendance-confirm';confirmLabel.append(confirmed,document.createTextNode('J’ai vérifié les noms, les réponses et les gardiens.'));actions.append(name,add);dialog.append(totals,list,actions,confirmLabel,save,apply,status);
 const unchanged=()=>identity===JSON.stringify([activeCoach.id,currentTraining.id,currentTraining.date,currentTraining.time]);
 function counts(){const c=trainingAttendanceCounts(rows);totals.textContent=c.players+' présents dont '+c.keepers+' G · '+c.absent+' absents · '+c.unknown+' sans réponse / à confirmer';apply.disabled=!confirmed.checked||c.players<2||c.players>80||c.keepers>Math.min(12,c.players-2);}
 const touched=new Set();
 function edit(row,key,value){touched.add(row);row[key]=value;confirmed.checked=false;counts();}
 function render(){list.replaceChildren();for(const row of rows){const line=el('div','report-panel'),who=el('strong','',row.name),response=el('select'),keeper=el('input'),included=el('input');response.setAttribute('aria-label','Réponse de '+row.name);for(const [value,label]of [['uncertain','Sans réponse / à confirmer'],['present','Présent'],['absent','Absent'],['injured','Blessé'],['other','Autre motif']])response.append(new Option(label,value));response.value=row.status;response.onchange=()=>{if(response.value==='present'&&!row.included){row.included=true;included.checked=true;}edit(row,'status',response.value);};keeper.type=included.type='checkbox';keeper.checked=row.keeper;included.checked=row.included;const k=el('label'),i=el('label');keeper.setAttribute('aria-label','Gardien · '+row.name);included.setAttribute('aria-label','Retenir comme joueur · '+row.name);k.append(keeper,document.createTextNode('Gardien'));i.append(included,document.createTextNode('Inclure'));keeper.onchange=()=>edit(row,'keeper',keeper.checked);included.onchange=()=>edit(row,'included',included.checked);line.classList.add('attendance-row');line.dataset.playerId=row.squadPlayerId||row.id;line.append(who,response,k,i);list.append(line);}counts();}
 add.onclick=()=>{if(!name.value.trim()||rows.length>=100)return;rows.push({id:crypto.randomUUID(),name:name.value.trim(),status:'uncertain',keeper:false,included:true});name.value='';confirmed.checked=false;render();};confirmed.onchange=counts;
 save.onclick=()=>{if(!unchanged()){status.textContent='Le rendez-vous a changé : fermez et rouvrez les présences.';return;}if(trainingStoreAttendance(rows,'manual',false)){savedRows=JSON.stringify(rows);status.textContent='Réponses enregistrées. L’effectif reste inchangé tant qu’il n’est pas validé.';}};
 apply.onclick=()=>{if(!unchanged()){status.textContent='Le rendez-vous a changé : fermez et rouvrez les présences.';return;}if(!confirmed.checked)return;if(trainingApplyAttendance(rows)){dialog.close();notify('Pointage enregistré. Les présences remontent dans l’effectif et le bilan.');}else status.textContent='Validation non enregistrée : vérifiez les noms, les gardiens et le stockage.';};
 document.body.append(dialog);dialog.addEventListener('cancel',event=>{if(!mayClose())event.preventDefault();});dialog.addEventListener('close',()=>dialog.remove(),{once:true});render();dialog.showModal();
 if(!old?.validatedAt && window.cruzaInviteStats){
   const initial=savedRows;
   cruzaInviteStats.proposed(currentTraining).then(answers=>{
     if(!dialog.open || !unchanged() || confirmed.checked || savedRows!==initial || currentTraining.attendance!==old)return;
     let count=0;
     for(const row of rows){
       const answer=answers.get(row.squadPlayerId||row.id);
       if(!answer || touched.has(row) || !row.included || row.status!=='uncertain' || row.pointedAt)continue;
       row.status=answer;count++;
     }
     if(count){
       render();
       status.textContent=count+' réponses des familles préremplies. Vérifiez les présences réelles avant de valider.';
     }
   }).catch(()=>{if(dialog.open)status.textContent='Réponses des familles indisponibles. Pointage manuel possible.';});
 }

}
document.addEventListener('DOMContentLoaded',()=>{
 const filters=document.querySelector('.coach-agenda-filters');for(const [id,label,type]of [['week','Un jour de la semaine','date'],['category','Catégorie','select'],['author','Éducateur de la fiche','select']]){const wrap=el('label','',label),input=el(type==='select'?'select':'input');input.id='coach-agenda-'+id;input.setAttribute('aria-label',label);if(type!=='select')input.type=type;wrap.append(input);filters.append(wrap);input.onchange=()=>{if(id==='week'&&input.value)$('coach-agenda-month').value='';renderCoachAgenda();};}
 const before=renderCoachAgenda;renderCoachAgenda=function(){for(const [id,values]of [['category',trainingLibrary.map(s=>s.category)],['author',trainingLibrary.map(s=>s.coach||activeCoach.name)]]){const input=$('coach-agenda-'+id),value=input.value;input.replaceChildren(new Option('Tous',''),...[...new Set(values.filter(Boolean))].sort().map(v=>new Option(v,v)));if([...input.options].some(o=>o.value===value))input.value=value;}before();};
 $('coach-agenda-month').onchange=()=>{$('coach-agenda-week').value='';renderCoachAgenda();};$('coach-agenda-all').onclick=()=>{$('coach-agenda-month').value='';$('coach-agenda-week').value='';renderCoachAgenda();};
 const panel=el('section','report-panel'),button=el('button','export','Présences de la séance'),summary=el('p','hint');button.id='training-attendance-open';button.type='button';button.onclick=trainingOpenAttendance;summary.id='training-attendance-summary';panel.append(button,summary);$('training-whatsapp').before(panel);
 const render=renderTrainingBlocks;renderTrainingBlocks=function(){render();renderAttendanceSummary();};renderAttendanceSummary();
 const clear=clubNetworkClear;clubNetworkClear=function(){$('training-attendance-dialog')?.close();clear();};
});
