// Onglet « Animations » : l'outil pions/animations sort de Match et devient une bibliothèque rangée par phase.
// Il réutilise le mode « simple » du terrain et la bibliothèque canonique (simpleLibrary) : aucune donnée déplacée.
document.addEventListener('DOMContentLoaded',()=>{
 const phases={defensive:'Animation défensive',offDef:'Transition OFF/DEF',offensive:'Animation offensive',defOff:'Transition DEF/OFF',setPiecesFor:'CPA offensif',setPiecesAgainst:'CPA défensif'};
 const OTHER='Autre / à ranger';
 const phaseOptions=()=>[...Object.entries(phases).map(([key,label])=>new Option(label,key)),new Option(OTHER,'')];
 const body=document.body,button=$('view-animations'),pitch=$('view-pitch');
 const otherViews=['home-mode','training-mode','reports-mode','coach-agenda-mode','club-network-mode','resources-mode','squad-mode'];
 const inAnimations=()=>body.classList.contains('simple-mode')&&!otherViews.some(c=>body.classList.contains(c));
 button.type='button';
 button.onclick=()=>workspaceNavigation.run('view-pitch',()=>{$('mode-simple').click();workspaceFlows.terrain.go(0);setEditing(false);});
 // « Match » ramène toujours à la composition, même appelé par code (menu du profil, liens) ; les accès
 // aux animations par code (restauration, liens « ouvrir l'animation ») recliquent mode-simple juste après.
 pitch.addEventListener('click',()=>{if(body.classList.contains('simple-mode'))activateTerrainBoard('composition');});
 // Le mode « simple » vit dans la vue terrain : le menu doit montrer Animations, pas Match.
 // Deux écrans : la liste seule, puis l'animation ouverte en grand (le terrain garde toute la hauteur).
 // Tout autre accès aux animations (liens, restauration, « Créer une animation » de la causerie) ouvre l'éditeur.
 let editing=true;
 function setEditing(value){editing=value;syncNavigation();paint();window.scrollTo({top:0});}
 $('mode-simple').addEventListener('click',()=>{editing=true;});
 function syncNavigation(){
  const on=inAnimations();body.classList.toggle('animations-list',on&&!editing);
  button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on));
  if(on){pitch.classList.remove('active');pitch.setAttribute('aria-pressed','false');}
 }
 new MutationObserver(syncNavigation).observe(body,{attributes:true,attributeFilter:['class']});

 // Phase de l'animation ouverte, enregistrée avec elle par saveSimpleSequence.
 const phaseLabel=el('label','report-field animation-phase-field','Phase de jeu'),phase=el('select');
 phase.id='simple-sequence-phase';phase.append(...phaseOptions());phaseLabel.append(phase);
 $('simple-sequence-name').closest('label').after(phaseLabel);
 const syncPhase=()=>{phase.value=simpleLibrary.find(e=>e.id===simpleState.sequenceId)?.phase||'';paint();};
 const openBefore=simpleExplanationOpen;
 simpleExplanationOpen=function(...args){const result=openBefore.apply(this,args);syncPhase();return result;};
 for(const id of ['tactical-animation-new','simple-eleven','mode-simple'])$(id)?.addEventListener('click',syncPhase); // après leur onclick, posé plus tôt

 // Bandeau de l'éditeur : retour à la liste et nom de l'animation ouverte.
 const bar=el('div','animation-editor-bar'),back=el('button','export','← Toutes mes animations'),current=el('strong','animation-editor-current');
 back.type='button';back.onclick=()=>setEditing(false);bar.append(back,current);
 document.querySelector('.terrain-simple-section').prepend(bar);
 // La liste de toutes les animations (écran d'arrivée de l'onglet).
 const panel=el('section','animation-shelf');panel.id='animation-shelf';panel.setAttribute('aria-labelledby','animation-shelf-title');
 const head=el('div','animation-shelf-head'),title=el('h2','','Mes animations');title.id='animation-shelf-title';
 const filterLabel=el('label','animation-shelf-filter','Phase'),filter=el('select');
 filter.append(new Option('Toutes les phases','all'),...phaseOptions());filterLabel.append(filter);
 const create=el('button','primary','+ Créer une animation');create.type='button';
 create.onclick=()=>{$('tactical-animation-new').click();setEditing(true);};
 const count=el('p','hint animation-shelf-count'),list=el('div','animation-shelf-list');
 head.append(title,filterLabel,create);panel.append(head,count,list);
 document.querySelector('.terrain-simple-section').prepend(panel);
 filter.onchange=paint;
 function pick(entry,control){$('simple-library').value=entry.id;simpleLibraryButtons();$(control).click();}
 function setPhase(entry,select){
  const next=simpleLibrary.map(e=>{if(e.id!==entry.id)return e;const copy={...e,updatedAt:new Date().toISOString()};if(select.value)copy.phase=select.value;else delete copy.phase;return copy;});
  try{simpleCommitLibrary(next);if(simpleState.sequenceId===entry.id)phase.value=select.value;notify('« '+entry.title+' » rangée dans : '+(phases[select.value]||OTHER)+'.');}
  catch{select.value=entry.phase||'';notify('Phase non enregistrée : l’animation reste inchangée.');}
 }
 function paint(){
  simpleRefreshLibrary();
  const opened=simpleLibrary.find(e=>e.id===simpleState.sequenceId);
  current.textContent=opened?'Animation ouverte : '+opened.title:'Nouvelle animation · pas encore enregistrée';
  const rows=simpleLibrary.filter(e=>filter.value==='all'||(e.phase||'')===filter.value);
  count.textContent=simpleLibrary.length?rows.length+' animation'+(rows.length>1?'s':'')+(filter.value==='all'?'':' dans cette phase'):'';
  list.replaceChildren();
  for(const entry of rows){
   const row=el('article','animation-shelf-row'),name=el('strong','',entry.title),select=el('select');
   if(entry.id===simpleState.sequenceId){row.classList.add('is-open');name.append(el('span','animation-shelf-open',' · ouverte'));}
   select.append(...phaseOptions());select.value=entry.phase||'';select.setAttribute('aria-label','Phase · '+entry.title);select.onchange=()=>setPhase(entry,select);
   const edit=el('button','export','Modifier'),remove=el('button','export animation-shelf-delete','Supprimer');edit.type=remove.type='button';
   edit.setAttribute('aria-label','Modifier '+entry.title);remove.setAttribute('aria-label','Supprimer '+entry.title);
   // Déjà ouverte : pas de confirmation, on la montre simplement.
   edit.onclick=()=>{if(simpleState.sequenceId!==entry.id)pick(entry,'simple-sequence-open');if(simpleState.sequenceId===entry.id)setEditing(true);};
   remove.onclick=()=>pick(entry,'simple-sequence-delete');
   row.append(name,select,edit,remove);list.append(row);
  }
  if(!rows.length)list.append(el('p','hint',simpleLibrary.length?'Aucune animation dans cette phase.':'Aucune animation enregistrée. Créez-en une : elle servira dans toutes vos causeries.'));
 }
 const savesBefore=renderSaves;
 renderSaves=function(...args){const value=savesBefore.apply(this,args);paint();return value;};
 syncPhase();syncNavigation();
});
