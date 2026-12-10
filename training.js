// Planification locale et adaptations proposées ; le coach reste responsable de la séance.
const trainingThemes=['Technique','Conservation','Relance','Pressing','Défense','Transitions','Largeur','Finition','Duels','Démarquage','CPA','Gardiens','Jeu global'];
const trainingLevels={discovery:'Découverte / reprise des bases',developing:'En développement',advanced:'Confirmé'};
const trainingSpaces={small:[32,24],quarter:[34,52],half:[68,52],full:[68,105],custom:[40,30]};
const trainingSpaceLabels={small:'Espace réduit',quarter:'Quart de terrain',half:'Demi-terrain',full:'Terrain entier',custom:'Dimensions libres'};
const trainingText=(s,max=12000)=>typeof s==='string'&&s.length<=max;
function localTrainingDate(date=new Date()){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');}
function trainingDateValid(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00');return !isNaN(d)&&localTrainingDate(d)===s;}
function newTraining(){const count=Math.min(80,Math.max(2,state.players.length)),age=Number(state.category?.match(/U(\d+)/i)?.[1]||18);return {teamContext:{...activeCoachTeam},version:1,id:crypto.randomUUID(),updatedAt:'',coach:activeCoach.name,team:activeCoachTeam.team||state.team,category:activeCoachTeam.category||state.category||'',date:localTrainingDate(),time:'18:30',duration:90,players:count,keepers:Math.min(1,count-2),age:Math.min(65,Math.max(12,age)),level:'developing',context:'District',space:'half',themes:['Relance'],notes:'',blocks:[]};}
function trainingAttendanceValid(a){return !!a&&a.version===1&&['manual','whatsapp'].includes(a.source)&&trainingDateValid(a.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)&&typeof a.validatedAt==='string'&&a.validatedAt.length<=40&&Array.isArray(a.rows)&&a.rows.length<=100&&new Set(a.rows.map(r=>r?.id)).size===a.rows.length&&a.rows.every(r=>r&&trainingText(r.id,200)&&!!r.id&&trainingText(r.name,100)&&['present','absent','uncertain'].includes(r.status)&&typeof r.keeper==='boolean'&&typeof r.included==='boolean');}
function trainingMatchSourceValid(m){return !!m&&trainingText(m.reportId,100)&&!!m.reportId&&trainingText(m.date,10)&&trainingText(m.opponent,12000)&&trainingText(m.objective,2000)&&trainingText(m.success,12000);}
function trainingValid(s){
 return s&&(s.bmfObjective===undefined||s.bmfObjective===''||typeof bmfSubcategories!=='undefined'&&Object.hasOwn(bmfSubcategories,s.bmfObjective)&&bmfSubcategories[s.bmfObjective].axis===bmfCanonicalCategory(s.bmfCategory))&&(s.bmfCategory===undefined||['','progress','finish','oppose','protect','complementary','ball','loss','win','off','ludic'].includes(s.bmfCategory))&&(s.attendance===undefined||trainingAttendanceValid(s.attendance))&&(s.creationMode===undefined||['manual','assisted'].includes(s.creationMode))&&(s.clubAdvice===undefined||trainingText(s.clubAdvice,8000))&&(s.coachingLoad===undefined||['normal','light'].includes(s.coachingLoad))&&(s.title===undefined||trainingText(s.title,100))&&(s.coach===undefined||trainingText(s.coach,70))&&s.version===1&&trainingText(s.id,100)&&!!s.id&&trainingText(s.updatedAt,100)&&trainingText(s.team,50)&&trainingText(s.category,30)&&trainingDateValid(s.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time)&&Number.isInteger(s.duration)&&s.duration>=30&&s.duration<=150&&Number.isInteger(s.players)&&s.players>=2&&s.players<=80&&Number.isInteger(s.keepers)&&s.keepers>=0&&s.keepers<=Math.min(12,s.players-2)&&Number.isInteger(s.age)&&s.age>=12&&s.age<=65&&Object.hasOwn(trainingLevels,s.level)&&['Loisir','District','Régional','National','Autre'].includes(s.context)&&(s.spaceWidth===undefined||Number.isInteger(s.spaceWidth)&&s.spaceWidth>=6&&s.spaceWidth<=105)&&(s.spaceLength===undefined||Number.isInteger(s.spaceLength)&&s.spaceLength>=6&&s.spaceLength<=120)&&Object.hasOwn(trainingSpaces,s.space)&&Array.isArray(s.themes)&&s.themes.length>=1&&s.themes.length<=3&&new Set(s.themes).size===s.themes.length&&s.themes.every(t=>trainingThemes.includes(t))&&trainingText(s.notes)&&Array.isArray(s.blocks)&&s.blocks.length<=20&&new Set(s.blocks.map(b=>b?.id)).size===s.blocks.length&&s.blocks.every(b=>b&&(b.parallelId===undefined||trainingText(b.parallelId,100)&&!!b.parallelId)&&(b.workshopPlayers===undefined||Number.isInteger(b.workshopPlayers)&&b.workshopPlayers>=2&&b.workshopPlayers<=80)&&(b.workshopKeepers===undefined||Number.isInteger(b.workshopKeepers)&&b.workshopKeepers>=0&&b.workshopKeepers<=12)&&(b.workshopKeepers===undefined||b.workshopKeepers<=(b.workshopPlayers??80)-2)&&(b.matchSource===undefined||trainingMatchSourceValid(b.matchSource))&&trainingText(b.id,100)&&(b.exerciseId==='custom'?trainingCustomValid(b.custom):trainingExercises.some(e=>e.id===b.exerciseId))&&(b.setupMinutes===undefined||Number.isInteger(b.setupMinutes)&&b.setupMinutes>=0&&b.setupMinutes<=15)&&(b.recoveryMinutes===undefined||b.exerciseId==='custom'&&Number.isInteger(b.recoveryMinutes)&&b.recoveryMinutes>=0&&b.recoveryMinutes<b.duration)&&Number.isInteger(b.duration)&&b.duration>=1&&b.duration<=120&&trainingText(b.notes)&&(b.bibleVariant===undefined||b.exerciseId!=='custom'&&bibleVariantValid(b.bibleVariant)));
}
let currentTraining=newTraining(),trainingLibrary=[];
try{const draft=JSON.parse(coachStorageGet('vestiaire-training-draft')||'null');if(trainingValid(draft))currentTraining=draft;const list=JSON.parse(coachStorageGet('vestiaire-training-library')||'[]');if(Array.isArray(list))trainingLibrary=list.filter(trainingValid);}catch{}
function saveTrainingDraft(){if(!trainingValid(currentTraining))return false;currentTraining.updatedAt=new Date().toISOString();try{coachStorageSet('vestiaire-training-draft',JSON.stringify(currentTraining));$('training-status').textContent='Brouillon conservé sur cet appareil · enregistrez la séance pour la retrouver dans la bibliothèque.';return true;}catch{$('training-status').textContent='Stockage plein ou indisponible : le brouillon n’a pas pu être enregistré.';return false;}}
// Répartition équilibrée : tous les présents sont affectés une seule fois, gardiens compris.
function trainingOrganisation(exercise,session=currentTraining){
 if(typeof biblePlan==='function'&&bibleKnowledge[exercise.id])return biblePlan(exercise,session,exercise.bibleVariant||{}).groups;
 const n=session.players;const count=Math.max(1,Math.min(Math.round(n/exercise.target),Math.floor(n/4)));const base=Math.floor(n/count),rest=n%count;let remainingGK=session.keepers;
 const groups=Array.from({length:count},(_,i)=>({players:base+(i<rest?1:0),keepers:0}));
 for(let i=0;remainingGK>0;i++){const g=groups[i%count];if(g.keepers<g.players-2){g.keepers++;remainingGK--;}}
 const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),available=trainingSpaces[session.space],factor=(session.age<15?.9:1)*(session.level==='discovery'?.9:session.level==='advanced'?1.1:1);
 return groups.map((g,index)=>{
 const desiredW=Math.round(exercise.width*Math.sqrt(g.players/exercise.target)*factor),desiredL=Math.round(exercise.length*Math.sqrt(g.players/exercise.target)*factor);const width=Math.max(6,Math.min(desiredW,Math.floor(available[0]/cols)-2)),length=Math.max(6,Math.min(desiredL,Math.floor(available[1]/rows)-2));
 let roles,allocation;
 if(exercise.kind==='circuit'){roles=g.players+' participants dans le circuit, gardiens inclus au jeu au pied';allocation=[g.players];}
 else if(exercise.kind==='possession'){const defenders=Math.min(2,Math.max(1,Math.floor(g.players/3)));roles=(g.players-defenders)+' en conservation + '+defenders+' à la récupération (gardiens inclus)';allocation=[g.players-defenders,defenders];}
 else if(exercise.kind==='duel'){const side=Math.floor(g.players/2),neutral=g.players%2;roles=side+' contre '+side+(neutral?' + 1 appui neutre':'')+' (gardiens inclus au jeu au pied)';allocation=[side,side,neutral];}
 else{const field=g.players-g.keepers,side=Math.floor(field/2),neutral=field%2;roles=side+' contre '+side+(neutral?' + 1 appui neutre':'')+(g.keepers?' + '+g.keepers+' gardien(s)'+(g.keepers>2?' dont '+(g.keepers-2)+' en rotation à chaque série':''):' · portes / mini-buts sans gardien');allocation=[side,side,neutral,g.keepers];}
 return {...g,index:index+1,width,length,roles,allocation,tight:width<desiredW||length<desiredL};
 });
}
function trainingAdaptation(exercise,s=currentTraining){
 const young=s.age<15,novice=s.level==='discovery',advanced=s.level==='advanced';
 return {level:novice?exercise.easier:advanced?exercise.harder:'Commencer par : '+exercise.easier+' Puis progresser vers : '+exercise.harder,
 load:s.coachingLoad==='light'?'À proximité du match : priorité technique et tactique, séries courtes et récupérations adaptées par le coach, sans chercher une charge élevée.':young||novice?'Séries courtes de 2 à 3 min, avec 1 min de récupération et de retour du coach. Ajuster selon l’observation.':'Séries de 3 à 4 min, avec 1 à 2 min de récupération et de retour du coach. Ajuster selon l’observation.',
 rotation:exercise.kind==='circuit'?'Changer de poste après chaque séquence ; tous les joueurs conservent un rôle.':'Permuter les rôles à chaque série ; les appuis et les gardiens en rotation participent sur la durée du bloc.',
 keeper:s.keepers===0?'Sans gardien : utiliser des portes ou mini-buts ; pour un thème gardien, travailler seulement le jeu au pied et changer de thème pour les gestes spécifiques.':exercise.kind==='duel'||exercise.kind==='possession'||exercise.kind==='circuit'?'Les gardiens comptent dans les présents et participent au jeu au pied, sans être ajoutés à l’effectif.':'Répartir les gardiens entre ateliers. Dans un atelier à un gardien, alterner les deux équipes sur le même but ; avec plus de deux, faire tourner à chaque série.'};
}
function trainingBlockMinutes(block){return block.duration+(block.setupMinutes||0);}
function trainingBlockBudget(block,session=currentTraining){
 if(block.exerciseId==='custom')return {setup:(block.setupMinutes||0)*60,work:block.recoveryMinutes===undefined?0:(block.duration-block.recoveryMinutes)*60,rest:(block.recoveryMinutes||0)*60,unallocated:block.recoveryMinutes===undefined?block.duration*60:0};
 const e=trainingExerciseForBlock(block),v=bibleInitialVariant(e,session,block.bibleVariant,true),t=bibleEffectiveTimeline(e,block.duration,session,v);
 return {setup:(block.setupMinutes||0)*60,work:t.totalWorkSeconds,rest:t.totalRestSeconds,unallocated:0};
}
function trainingBudget(session=currentTraining){return session.blocks.reduce((sum,b)=>{const v=trainingBlockBudget(b,session);for(const k of Object.keys(sum))sum[k]+=v[k];return sum;},{setup:0,work:0,rest:0,unallocated:0});}
function trainingBudgetText(b){return bibleTime(b.work)+' d’activité · '+bibleTime(b.rest)+' de récupération · '+bibleTime(b.setup)+' d’installation'+(b.unallocated?' · '+bibleTime(b.unallocated)+' activité/récupération à préciser':'');}
function trainingCommitBlocks(change,keep=false){const previous=currentTraining,next=structuredClone(currentTraining);if(change(next.blocks)===false)return false;trainingNormalizeStages(next.blocks);if(!trainingValid(next)){notify('Réglage incompatible avec la durée ou les récupérations du bloc.');return false;}if(keep&&typeof workspaceKeepDraft==='function'&&!workspaceKeepDraft('training',previous))return false;currentTraining=next;if(!saveTrainingDraft()){currentTraining=previous;notify('Modification non conservée : votre déroulé précédent est maintenu.');return false;}renderTrainingBlocks();return true;}
function trainingTotal(){return trainingSessionStages(currentTraining).at(-1)?.end||0;}
function trainingFinish(){const [h,m]=currentTraining.time.split(':').map(Number),total=h*60+m+trainingTotal();return String(Math.floor(total/60)%24).padStart(2,'0')+':'+String(total%60).padStart(2,'0')+(total>=1440?' (lendemain)':'');}
function syncTrainingForm(){
 bmfSubcategorySelect($('training-bmf-objective'),bmfCanonicalCategory(currentTraining.bmfCategory||''),currentTraining.bmfObjective||'');$('training-bmf-objective-label').hidden=false;
 const values={title:currentTraining.title||'',team:currentTraining.team,category:currentTraining.category,date:currentTraining.date,time:currentTraining.time,duration:currentTraining.duration,players:currentTraining.players,keepers:currentTraining.keepers,age:currentTraining.age,level:currentTraining.level,context:currentTraining.context,'bmf-category':bmfCanonicalCategory(currentTraining.bmfCategory||''),'bmf-objective':currentTraining.bmfObjective||'','coaching-load':currentTraining.coachingLoad||'normal','space-size':currentTraining.space,notes:currentTraining.notes};for(const [key,value] of Object.entries(values))if($('training-'+key).value!==String(value))$('training-'+key).value=value;
 if($('training-space-width')){$('training-space-width').value=currentTraining.spaceWidth||40;$('training-space-length').value=currentTraining.spaceLength||30;$('training-space-dimensions').hidden=currentTraining.space!=='custom';}
 $('training-themes').replaceChildren();trainingThemes.forEach(theme=>{const label=el('label');const input=el('input');input.type='checkbox';input.checked=currentTraining.themes.includes(theme);input.onchange=()=>{if(input.checked){if(currentTraining.themes.length>=3){input.checked=false;return notify('Trois thèmes prioritaires maximum.');}currentTraining.themes.push(theme);}else{if(currentTraining.themes.length===1){input.checked=true;return notify('Gardez au moins un thème.');}currentTraining.themes=currentTraining.themes.filter(t=>t!==theme);}saveTrainingDraft();};label.append(input,document.createTextNode(theme));$('training-themes').append(label);});
}
function applyTrainingForm(){
 const mapping={team:'team',category:'category',date:'date',time:'time',duration:'duration',players:'players',keepers:'keepers',age:'age',level:'level',context:'context','bmf-category':'bmfCategory','bmf-objective':'bmfObjective','coaching-load':'coachingLoad','space-size':'space',notes:'notes'},candidate=structuredClone(currentTraining);let invalid=false;
 for(const [id,key] of Object.entries(mapping)){const input=$('training-'+id);input.setCustomValidity('');if(!input.checkValidity()){input.reportValidity();invalid=true;break;}candidate[key]=['duration','players','keepers','age'].includes(key)?Number(input.value):input.value;}
 if(invalid)return false;
 if(candidate.bmfObjective!==(currentTraining.bmfObjective||'')||bmfCanonicalCategory(candidate.bmfCategory)!==bmfCanonicalCategory(currentTraining.bmfCategory)){const themes=bmfTrainingThemes(candidate.bmfCategory,candidate.bmfObjective);if(themes.length)candidate.themes=themes;}
 if(candidate.category!==currentTraining.category){const ages=[...candidate.category.matchAll(/\bU\s*(\d{2})(?!\d)/gi)].map(m=>Number(m[1]));if(ages.length){candidate.age=Math.max(12,Math.min(65,Math.max(...ages)));$('training-age').value=candidate.age;}else if(/s[ée]niors?|v[ée]t[ée]rans?/i.test(candidate.category)&&candidate.age<18){candidate.age=18;$('training-age').value=18;}}
 if(candidate.keepers>Math.min(12,candidate.players-2)){$('training-keepers').setCustomValidity('Gardez au moins deux joueurs de champ ; 12 gardiens maximum.');$('training-keepers').reportValidity();return false;}
 if(candidate.space==='custom'){for(const [id,key] of [['training-space-width','spaceWidth'],['training-space-length','spaceLength']]){const input=$(id);if(input){if(!input.checkValidity()){input.reportValidity();return false;}candidate[key]=Number(input.value);}}}else{delete candidate.spaceWidth;delete candidate.spaceLength;}
 if(!trainingValid(candidate))return false;const previous=currentTraining;currentTraining=candidate;if(!saveTrainingDraft()){currentTraining=previous;return false;}if(previous.bmfCategory!==candidate.bmfCategory&&$('bible-bmf-category'))$('bible-bmf-category').value=bmfCanonicalCategory(candidate.bmfCategory||'');if(previous.bmfObjective!==candidate.bmfObjective&&$('training-filter'))$('training-filter').value=candidate.bmfObjective||'';renderTrainingBlocks();renderTrainingCatalogue();renderTrainingWeek();return true;
}
for(const key of ['team','category','date','time','duration','players','keepers','age','level','context','bmf-category','bmf-objective','coaching-load','space-size','notes'])$('training-'+key).addEventListener('change',()=>{if(key==='bmf-category'){bmfSubcategorySelect($('training-bmf-objective'),$('training-bmf-category').value);$('training-bmf-objective-label').hidden=false;}if(key==='bmf-objective'&&$('training-bmf-objective').value){const value=$('training-bmf-objective').value;$('training-bmf-category').value=bmfSubcategories[value].axis;bmfSubcategorySelect($('training-bmf-objective'),$('training-bmf-category').value,value);}applyTrainingForm();});
function trainingFieldNote(block){const label=el('label','report-field','Mes ajustements / matériel');const input=el('textarea');input.rows=2;input.maxLength=12000;input.value=block.notes;input.oninput=()=>{block.notes=input.value;saveTrainingDraft();};label.append(input);return label;}
function trainingExerciseDetail(exercise,session=currentTraining,options={}){
 if(typeof bibleExerciseDetail==='function'&&bibleKnowledge[exercise.id]&&!exercise.custom)return bibleExerciseDetail(exercise,session,options);
 if(exercise.custom)return trainingCustomDetail(exercise.custom,session);
 const root=el('div','training-detail');root.append(el('p','training-goal',exercise.goal),trainingDiagram(exercise,session));root.append(el('p','','Matériel proposé : '+(exercise.kind==='circuit'?session.players+' ballons':Math.max(2,Math.ceil(session.players/exercise.target)*2)+' ballons, réserve comprise')+', coupelles, chasubles de trois couleurs'+(['game','finish','cpa'].includes(exercise.kind)?', buts disponibles ou portes de coupelles':'')+'.'));const org=trainingOrganisation(exercise,session);const list=el('ul','training-organisation');org.forEach(g=>list.append(el('li','',('Atelier '+g.index+' · '+g.players+' joueurs dont '+g.keepers+' gardien(s) · '+g.width+' × '+g.length+' m\n'+g.roles))));root.append(list);
 if(org.some(g=>g.tight))root.append(el('p','training-alert','Surface limitée : l’espace par atelier a été réduit. Validez l’installation ; si le jeu devient trop dense, privilégiez des portes et des situations courtes ou élargissez la zone.'));
 root.append(el('h4','','Consignes'));const rules=el('ol');exercise.rules.forEach(rule=>rules.append(el('li','',rule)));root.append(rules,el('h4','','Le coach observe'));exercise.cues.forEach(cue=>root.append(el('p','',cue)));root.append(el('p','training-success','Réussite observable : '+exercise.success));const adaptation=trainingAdaptation(exercise,session);
 for(const [title,text] of [['Adapter au niveau',adaptation.level],['Rythme proposé',adaptation.load],['Rotations',adaptation.rotation],['Gardiens',adaptation.keeper]]){const p=el('p');p.append(el('strong','',title+' : '),document.createTextNode(text));root.append(p);}return root;
}
function renderTrainingBlocks(){
 if(typeof bibleDisposeDiagrams==='function')bibleDisposeDiagrams($('training-blocks'));
 for(const block of currentTraining.blocks)if(block.bibleVariant?.autoProfile===true){const exercise=trainingExercises.find(e=>e.id===block.exerciseId);if(exercise)block.bibleVariant=bibleInitialVariant(exercise,currentTraining,block.bibleVariant);}
 const total=trainingTotal();$('training-total').textContent=total+' / '+currentTraining.duration+' min prévues · fin '+trainingFinish();$('training-total').classList.toggle('training-alert',total!==currentTraining.duration);
 $('training-blocks').replaceChildren();if(!currentTraining.blocks.length)$('training-blocks').append(el('p','hint','Ajoutez vos propres exercices ou choisissez des fiches dans la bibliothèque pour construire votre séance.'));
 let overview=$('training-block-overview');if(!overview){overview=el('div','training-block-overview');overview.id='training-block-overview';$('training-blocks').before(overview);}overview.replaceChildren();overview.hidden=!currentTraining.blocks.length;
 const removeBlock=block=>{const index=currentTraining.blocks.findIndex(b=>b.id===block.id);if(index<0)return;if(trainingCommitBlocks(blocks=>blocks.splice(index,1),true))notify('Exercice retiré de la séance.');};
 let draggedBlockId=null;
 if(currentTraining.blocks.length)overview.append(el('strong','','Votre séance · '+currentTraining.blocks.length+' exercice'+(currentTraining.blocks.length>1?'s':'')));
 currentTraining.blocks.forEach((block,index)=>{
 const stage=trainingSessionStages(currentTraining).find(s=>s.blocks.some(b=>b.id===block.id)),exercise=trainingExerciseForBlock(block),card=el('article','report-panel training-block');const head=el('div','section-heading');head.append(el('h3','',(index+1)+'. '+exercise.title),el('span','',stage.start+'′ — '+stage.end+'′'));card.append(head,el('p','hint',exercise.method+' · '+exercise.theme));
 const controls=el('div','training-block-controls');const label=el('label','','Activité + récupération (min)');const minutes=el('input');minutes.type='number';minutes.min=1;minutes.max=120;minutes.step=1;minutes.value=block.duration;minutes.onchange=()=>{if(!minutes.checkValidity()){minutes.reportValidity();return;}if(!trainingCommitBlocks(blocks=>{blocks[index].duration=Number(minutes.value);}))minutes.value=block.duration;};label.append(minutes);controls.append(label);
 const setupLabel=el('label','','Installation avant (min)'),setup=el('input');setup.type='number';setup.min=0;setup.max=15;setup.step=1;setup.value=block.setupMinutes||0;setup.title='0 si le matériel est déjà installé';setup.onchange=()=>{if(!setup.checkValidity())return setup.reportValidity();if(!trainingCommitBlocks(blocks=>{blocks[index].setupMinutes=Number(setup.value);}))setup.value=block.setupMinutes||0;};setupLabel.append(setup);controls.append(setupLabel);
 if(block.exerciseId==='custom'){const restLabel=el('label','','Récupération comprise (min)'),rest=el('input');rest.type='number';rest.min=0;rest.max=block.duration-1;rest.placeholder='À préciser';rest.value=block.recoveryMinutes??'';rest.onchange=()=>{if(!rest.checkValidity())return rest.reportValidity();trainingCommitBlocks(blocks=>{if(rest.value==='')delete blocks[index].recoveryMinutes;else blocks[index].recoveryMinutes=Number(rest.value);});};restLabel.append(rest);controls.append(restLabel);}

 for(const [text,delta] of [['↑',-1],['↓',1]]){const b=el('button','export',text);b.setAttribute('aria-label',delta<0?'Monter cet exercice':'Descendre cet exercice');b.disabled=index+delta<0||index+delta>=currentTraining.blocks.length;b.onclick=()=>{const other=index+delta;trainingCommitBlocks(blocks=>{[blocks[index],blocks[other]]=[blocks[other],blocks[index]];});};controls.append(b);}
 if(block.exerciseId!=='custom'&&typeof openBibleVariant==='function'){const edit=el('button','export','Personnaliser');edit.onclick=()=>openBibleVariant(trainingExerciseForBlock(block),block);controls.append(edit);}
 if(block.exerciseId==='custom'){const edit=el('button','export','Modifier mon exercice');edit.onclick=()=>openCustomTrainingExercise(block);controls.append(edit);}
 const replace=el('button','export','Remplacer');replace.type='button';replace.onclick=()=>trainingReplaceBlock(block.id);controls.append(replace);
 const remove=el('button','export training-remove-exercise','Retirer l’exercice');remove.type='button';remove.onclick=()=>removeBlock(block);controls.append(remove);card.append(controls,el('p','hint training-block-budget',trainingBudgetText(trainingBlockBudget(block))));
 const overviewRow=el('div','training-overview-row'),jump=el('button','training-overview-jump',(index+1)+'. '+exercise.title),quickRemove=el('button','training-overview-remove','×');jump.type=quickRemove.type='button';jump.onclick=()=>card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});quickRemove.setAttribute('aria-label','Retirer '+exercise.title+' de la séance');quickRemove.onclick=()=>removeBlock(block);const slot=el('span','training-overview-time',stage.start+'′–'+stage.end+'′');
 overviewRow.append(slot,jump,el('span','',stage.parallel?'En parallèle':trainingBlockMinutes(block)+' min'));
 if(!stage.parallel){
  const reorder=el('div','training-overview-order');
  const grip=el('span','training-overview-grip','⠿');
  grip.draggable=true;grip.title='Glisser pour déplacer '+exercise.title;
  grip.setAttribute('aria-hidden','true');
  grip.ondragstart=event=>{
   draggedBlockId=block.id;
   event.dataTransfer.setData('text/plain',block.id);
   event.dataTransfer.effectAllowed='move';
  };
  grip.ondragend=()=>{draggedBlockId=null;};
  overviewRow.ondragover=event=>{
   if(draggedBlockId&&draggedBlockId!==block.id){event.preventDefault();event.dataTransfer.dropEffect='move';}
  };
  overviewRow.ondrop=event=>{
   if(!draggedBlockId||draggedBlockId===block.id)return;
   event.preventDefault();
   const source=currentTraining.blocks.findIndex(entry=>entry.id===draggedBlockId);
   if(source<0)return;
   trainingCommitBlocks(blocks=>blocks.splice(index,0,blocks.splice(source,1)[0]));
  };
  overviewRow.prepend(grip);
  for(const [delta,label] of [[-1,'Monter'],[1,'Descendre']]){
   const button=el('button','export',delta<0?'↑':'↓');button.type='button';
   button.setAttribute('aria-label',label+' '+exercise.title);
   const adjacent=currentTraining.blocks[index+delta];
   button.disabled=!adjacent||Boolean(adjacent.parallelId);
   button.onclick=()=>trainingCommitBlocks(blocks=>{
    [blocks[index],blocks[index+delta]]=[blocks[index+delta],blocks[index]];
   });
   reorder.append(button);
  }
  overviewRow.append(reorder);
 }
 overviewRow.append(quickRemove);overview.append(overviewRow);
 if(block.exerciseId==='custom'&&typeof clubTrainingBlockCard==='function'){
  const workshop=clubTrainingBlockCard(block,index,{session:trainingSessionForBlock(block,currentTraining)});
  workshop.querySelector('h3').remove();workshop.querySelector('.training-sequence-number').remove();card.append(workshop,trainingFieldNote(block));
 }else{const detail=el('details');detail.open=true;detail.append(el('summary','','Organisation, consignes et adaptations'),trainingExerciseDetail(exercise,trainingSessionForBlock(block,currentTraining),{duration:block.duration,variant:block.bibleVariant,blockId:block.id}),trainingFieldNote(block));card.append(detail);}
 const illustration=trainingIllustration(exercise);if(illustration)card.append(illustration);$('training-blocks').append(card);
 });
}
function renderTrainingCatalogue(){
 if(typeof renderBibleCatalogue==='function')return renderBibleCatalogue();
 const query=$('training-search').value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),theme=$('training-filter').value;$('training-catalogue').replaceChildren();let count=0;
 trainingAvailableExercises().filter(e=>(!theme||e.theme===theme)&&(e.title+' '+e.theme+' '+e.goal).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(query)).forEach(exercise=>{count++;const card=el('article','training-catalogue-card');card.append(el('span','eyebrow',exercise.method+' · '+exercise.theme),el('h3','',exercise.title),el('p','',exercise.goal));const details=el('details');details.append(el('summary','','Voir la fiche adaptée'),trainingExerciseDetail(exercise));const add=el('button','export','+ Ajouter à la séance');add.onclick=()=>{if(!applyTrainingForm())return notify('Vérifiez le groupe et le rendez-vous.');if(currentTraining.blocks.length>=20)return notify('20 blocs maximum.');currentTraining.blocks.push({id:crypto.randomUUID(),exerciseId:exercise.id,duration:12,notes:''});saveTrainingDraft();renderTrainingBlocks();};card.append(details,add);const illustration=trainingIllustration(exercise);if(illustration)card.append(illustration);$('training-catalogue').append(card);});if(!count)$('training-catalogue').append(el('p','hint','Aucun exercice trouvé. Essayez un autre thème.'));
}
for(const theme of [...new Set(trainingExercises.map(e=>e.theme))]){const option=el('option','',theme);option.value=theme;$('training-filter').append(option);}
$('training-search').oninput=renderTrainingCatalogue;$('training-filter').onchange=renderTrainingCatalogue;
function generateTraining(){
 if(!trainingAvailableExercises().length)return notify('Choisissez les nouvelles fiches dans Exercices, puis « Voir et ajouter à ma séance ». Les anciennes propositions automatiques ont été retirées.');
 if(!applyTrainingForm())return notify('Vérifiez les réglages du groupe.');if(currentTraining.blocks.length&&!confirm('Remplacer le déroulé actuel par une proposition adaptée ?'))return;
 const proposal=localCoachPlan(currentTraining);
 currentTraining.blocks=proposal.blocks.map(b=>({id:crypto.randomUUID(),...b}));
 currentTraining.clubAdvice=proposal.summary;currentTraining.coachingLoad=proposal.load;
 saveTrainingDraft();renderTrainingBlocks();notify('Proposition créée : '+currentTraining.duration+' minutes, à valider et ajuster.');
}
$('training-generate').onclick=generateTraining;
$('training-report-link').onclick=()=>{const text=[currentReport.plan.priority,currentReport.analysis.improveAttack,currentReport.analysis.improveDefence].filter(v=>v.trim()).join('\n');if(!text)return notify('Le rapport ouvert ne contient pas encore de priorité ou d’axe de progrès.');if(currentTraining.notes.trim()&&!confirm('Remplacer l’objectif personnalisé par les priorités du rapport ouvert ?'))return;currentTraining.notes=text.slice(0,12000);syncTrainingForm();saveTrainingDraft();};
function trainingWeekStart(value){const d=new Date(value+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return localTrainingDate(d);}
function renderTrainingWeek(){
 const root=$('training-week');root.replaceChildren();const monday=trainingWeekStart(currentTraining.date);const end=new Date(monday+'T12:00:00');end.setDate(end.getDate()+6);const sunday=localTrainingDate(end);root.append(el('strong','','Semaine du '+new Date(monday+'T12:00:00').toLocaleDateString('fr-FR')));
 const sessions=trainingLibrary.filter(s=>!s.libraryOnly&&s.date>=monday&&s.date<=sunday).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 if(!sessions.length)root.append(el('p','hint','Aucune séance enregistrée cette semaine.'));sessions.forEach(s=>{const b=el('button','export',new Date(s.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'short'})+' · '+s.time+' · '+(s.title||s.team));b.onclick=()=>loadTraining(s);root.append(b);});
}
function renderTrainingLibrary(){const select=$('training-library');select.replaceChildren();const empty=el('option','','Ouvrir une séance…');empty.value='';select.append(empty);[...trainingLibrary].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).forEach(s=>{const option=el('option','',(s.title?s.title+' · ':'')+(s.libraryOnly?'Non planifiée':s.date+' · '+s.time)+' · '+s.team);option.value=s.id;select.append(option);});select.value=trainingLibrary.some(s=>s.id===currentTraining.id)?currentTraining.id:'';renderTrainingWeek();}
function loadTraining(session){if(!confirm('Ouvrir cette séance ? Le brouillon courant sera remplacé.')){renderTrainingLibrary();return;}if(typeof workspaceReplaceDraft==='function'){workspaceReplaceDraft('training',session);return;}currentTraining=structuredClone(session);saveTrainingDraft();syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();renderTrainingLibrary();}
$('training-library').onchange=e=>{const session=trainingLibrary.find(s=>s.id===e.target.value);if(session)loadTraining(session);};
// Clear only after a successful library write; never delete the saved document.
function trainingResetAfterSave(){
 const next=newTraining();next.title='';next.creationMode='manual';
 try{coachStorageSet('vestiaire-training-draft',JSON.stringify(next));}
 catch{notify('Séance enregistrée, mais le formulaire ne peut pas être réinitialisé. Votre saisie reste accessible.');return false;}
 currentTraining=next;
 window.trainingAssistantAZ?.reset();
 syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();renderTrainingLibrary();
 window.trainingWizard?.go(0);
 const root=$('training-space');root.scrollTop=0;
 root.querySelectorAll('.training-step').forEach(page=>page.scrollTop=0);
 $('training-status').textContent='Séance enregistrée · prêt pour une nouvelle séance.';
 return true;
}
$('training-save').onclick=()=>{if(!applyTrainingForm())return notify('Vérifiez les champs de la séance.');try{if(typeof trainingAgendaPrepareSave==='function')currentTraining=trainingAgendaPrepareSave(currentTraining);}catch(error){notify(error.message);return false;}currentTraining.coach=activeCoach.name;const next=[structuredClone(currentTraining),...trainingLibrary.filter(s=>s.id!==currentTraining.id)];try{coachStorageSet('vestiaire-training-library',JSON.stringify(next));trainingLibrary=next;renderTrainingLibrary();document.dispatchEvent(new CustomEvent('training-library-updated'));$('training-status').textContent='Séance enregistrée dans la bibliothèque.';notify('Séance enregistrée.');const savedId=currentTraining.id,owner=activeCoach.id+':'+activeCoachTeam.id;queueMicrotask(()=>{if(currentTraining.id===savedId&&owner===activeCoach.id+':'+activeCoachTeam.id)trainingResetAfterSave();});return true;}catch(error){notify(error.code==='local_library_conflict'?clubNetworkMessage(error):'Stockage plein : la séance n’a pas pu être enregistrée.');return false;}};
$('training-new').onclick=()=>{if(!confirm('Créer une nouvelle séance ? Enregistrez le brouillon actuel pour le retrouver.'))return;const mode=currentTraining.creationMode,next=newTraining();if(mode)next.creationMode=mode;if(typeof workspaceReplaceDraft==='function'){workspaceReplaceDraft('training',next);return;}currentTraining=next;saveTrainingDraft();syncTrainingForm();renderTrainingBlocks();renderTrainingLibrary();renderTrainingCatalogue();};
$('training-duplicate').onclick=()=>{if(!applyTrainingForm())return;currentTraining=structuredClone(currentTraining);currentTraining.id=crypto.randomUUID();currentTraining.title=(currentTraining.title||'Séance').slice(0,92)+' (copie)';delete currentTraining.attendance;saveTrainingDraft();syncTrainingForm();renderTrainingLibrary();notify('Séance dupliquée en brouillon : choisissez sa date puis enregistrez-la.');};
$('training-delete').onclick=()=>{if(!trainingLibrary.some(s=>s.id===currentTraining.id))return notify('Cette séance est uniquement un brouillon.');if(!confirm('Retirer cette séance de la bibliothèque ? Le brouillon reste accessible.'))return;const next=trainingLibrary.filter(s=>s.id!==currentTraining.id);try{coachStorageSet('vestiaire-training-library',JSON.stringify(next));trainingLibrary=next;renderTrainingLibrary();}catch{notify('Impossible de modifier le stockage.');}};
function trainingDocument(){
 const root=el('article','report-document');const head=el('div','report-doc-heading');head.append(el('div','eyebrow','STADE MAYENNAIS · SÉANCE DE LA SEMAINE'),el('h1','',currentTraining.title||'Fiche de séance'),el('p','',[currentTraining.team,currentTraining.category].filter(Boolean).join(' · ')));root.append(head);root.append(el('p','','Coach : '+(currentTraining.coach||activeCoach.name)));
 root.append(el('p','',(currentTraining.libraryOnly?'Séance non planifiée':new Date(currentTraining.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',year:'numeric',month:'long',day:'numeric'})+' · '+currentTraining.time+' → '+trainingFinish())),el('p','',currentTraining.players+' joueurs dont '+currentTraining.keepers+' gardien(s) · âge repère '+currentTraining.age+' ans · '+trainingLevels[currentTraining.level]+' · '+currentTraining.context),el('p','',trainingTotal()+' minutes, installation comprise / objectif '+currentTraining.duration+' min · thèmes : '+currentTraining.themes.join(', ')));
 if(currentTraining.bmfCategory&&typeof bmfCategoryLabel==='function')root.append(el('p','exercise-classification','Intention de séance : '+[bmfCategoryLabel(currentTraining.bmfCategory),bmfObjectiveLabel(currentTraining.bmfObjective)].filter(Boolean).join(' · ')));
 root.append(el('p','',trainingBudgetText(trainingBudget())));
 const review=trainingReview(currentTraining);root.append(el('h2','','Matériel à préparer'),el('p','',bibleMaterialText(review.material)||'Voir le matériel des exercices personnels.'));if(currentTraining.blocks.some(b=>b.exerciseId==='custom'))root.append(el('p','hint','Compléter avec le matériel des exercices personnels.'));for(const stage of trainingSessionStages(currentTraining).filter(s=>s.parallel)){root.append(el('h2','',stage.start+'′–'+stage.end+'′ · ateliers simultanés'),el('p','',stage.blocks.map(b=>{const d=trainingStageBlockData(b,currentTraining);return trainingExerciseForBlock(b).title+' : '+d.players+' joueurs dont '+d.keepers+' G';}).join(' · ')),el('p','','Signal commun pour tourner. Recomposer les groupes si leurs effectifs diffèrent.'));for(const warning of trainingStageReview(stage,currentTraining).warnings)root.append(el('p','training-alert',warning));}
 if(trainingTotal()!==currentTraining.duration)root.append(el('p','training-alert','Le total du déroulé diffère de la durée prévue. Ajustez les blocs avant la séance.'));
 root.append(el('p','','Espace disponible : '+trainingSpaceLabels[currentTraining.space]+' · '+[bibleAvailable(currentTraining).width,bibleAvailable(currentTraining).length].join(' × ')+' m (repère)'));
 if(currentTraining.notes.trim())reportPrintText(root,'Objectif et contexte',currentTraining.notes);if(currentTraining.clubAdvice)reportPrintText(root,'Proposition de l’assistant du club',currentTraining.clubAdvice);
 currentTraining.blocks.forEach((block,index)=>{const exercise=trainingExerciseForBlock(block),stage=trainingSessionStages(currentTraining).find(s=>s.blocks.some(b=>b.id===block.id)),section=el('section');section.append(el('h2','',(index+1)+'. '+exercise.title+' · '+stage.start+'′ à '+stage.end+'′ ('+(stage.parallel?'en parallèle · ':'')+stage.minutes+' min)'),el('p','',exercise.method+' · '+exercise.theme),trainingExerciseDetail(exercise,trainingSessionForBlock(block,currentTraining),{duration:block.duration,variant:block.bibleVariant,printing:true}));if(block.notes.trim())reportPrintText(section,'Ajustements du coach / matériel',block.notes);section.insertBefore(el('p','',trainingBudgetText(trainingBlockBudget(block))),section.children[1]);root.append(section);});
 root.append(el('p','hint','Proposition pédagogique du club à adapter au groupe et aux conditions réelles. Classement des exercices par intentions de jeu.'));return root;
}
const trainingPrintRoot=el('div');trainingPrintRoot.id='training-print';document.body.append(trainingPrintRoot);
function prepareTrainingPrint(){if(!document.body.classList.contains('training-mode'))return;trainingPrintRoot.replaceChildren(trainingDocument());document.body.classList.add('training-printing');document.title=(currentTraining.title||'Séance')+' — '+currentTraining.team+' — '+currentTraining.date;}
window.addEventListener('beforeprint',prepareTrainingPrint);window.addEventListener('afterprint',()=>document.body.classList.remove('training-printing'));
$('training-pdf').onclick=()=>{if(!applyTrainingForm())return notify('Vérifiez les champs avant l’export.');prepareTrainingPrint();window.print();};
function setTrainingView(on){
 if(on){setReportView(false);stopAnimation();if(!currentTraining.updatedAt&&!currentTraining.blocks.length){currentTraining.team=state.team;currentTraining.category=state.category||'';currentTraining.age=Math.max(12,Math.min(65,Number(state.category?.match(/U(\d+)/i)?.[1]||18)));}document.body.classList.add('training-mode');$('training-space').hidden=false;for(const id of ['view-pitch','view-reports']){$(id).classList.remove('active');$(id).setAttribute('aria-pressed','false');}syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();renderTrainingLibrary();}
 else{document.body.classList.remove('training-mode');$('training-space').hidden=true;}
 $('view-training').classList.toggle('active',on);$('view-training').setAttribute('aria-pressed',String(on));
}
$('view-training').onclick=()=>setTrainingView(true);for(const id of ['view-pitch','view-reports'])$(id).addEventListener('click',()=>setTrainingView(false));
syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();renderTrainingLibrary();

for(const id of ['date','time','duration','players','keepers','age'])$('training-'+id).required=true;
$('training-notes').addEventListener('input',e=>{currentTraining.notes=e.target.value;saveTrainingDraft();});

function trainingIllustration(exercise){
 const mapping={press:'press',trap:'trap',build:'build','keeper-feet':'build',triangle:'third'};const scenario=mapping[exercise.id];if(!scenario)return null;
 const button=el('button','export','Illustrer le principe au tableau');button.style.marginTop='12px';button.onclick=()=>{
 if(!applyTrainingForm())return notify('Vérifiez les réglages de la séance.');if(!confirm('Ouvrir une illustration du principe ? Le tableau de pions sera réinitialisé ; votre séance est conservée.'))return;
 $('view-pitch').click();$('mode-simple').click();loadSimple(scenario);notify('Illustration pédagogique du principe : adaptez-la à votre exercice.');
 };return button;
}

$('training-title').oninput=e=>{currentTraining.title=e.target.value;saveTrainingDraft();};
$('training-rename').onclick=()=>openDocumentName('Renommer la séance',currentTraining.title||'Séance du '+currentTraining.date,name=>{currentTraining.title=name;$('training-title').value=name;$('training-save').click();});
