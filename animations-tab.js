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
 function setEditing(value){editing=value;syncNavigation();paint();window.scrollTo({top:0});requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));} // recalcule la taille du terrain (barre de lecture au-dessus)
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
 simpleExplanationOpen=function(...args){const result=openBefore.apply(this,args);customTool='move';customArrowStep=0;renderCustomTools();syncPhase();return result;}; // on ouvre en déplacement des pions
 for(const id of ['tactical-animation-new','simple-eleven','mode-simple'])$(id)?.addEventListener('click',syncPhase); // après leur onclick, posé plus tôt

 // Bandeau de l'éditeur : retour à la liste et nom de l'animation ouverte.
 const bar=el('div','animation-editor-bar'),back=el('button','export','← Toutes mes animations'),current=el('strong','animation-editor-current');
 back.type='button';back.onclick=()=>setEditing(false);bar.append(back,current);
 document.querySelector('.terrain-simple-section').prepend(bar);
 // La liste de toutes les animations (écran d'arrivée de l'onglet).
 const panel=el('section','animation-shelf');panel.id='animation-shelf';panel.setAttribute('aria-labelledby','animation-shelf-title');
 // Bandeau du haut : créer une animation. Dessous : la bibliothèque, filtrée par phase.
 const banner=el('div','animation-shelf-banner'),bannerText=el('div','animation-shelf-banner-text');
 bannerText.append(el('h1','','Animations tactiques'),el('p','','Prépare une action sur le terrain et réutilise-la dans ta causerie.'));
 const create=el('button','primary','Créer une animation');
 const example=el('button','export','Essayer un exemple');
 create.type=example.type='button';
 function openNew(){
  $('tactical-animation-new').click();
  setEditing(true);
  $('simple-board').querySelector('.tactic-fs-open-button')?.click();
 }
 create.onclick=openNew;
 example.onclick=()=>{
  openNew();
  simpleState.sequenceTitle='Relance · sortie côté droit';
  simpleState.showOpponents=false;
  const defender=simpleState.tokens.find(token=>token.side==='own'&&token.label==='2');
  const goalkeeper=simpleState.tokens.find(token=>token.side==='own'&&token.label==='1');
  simpleState.customBase.ball={x:goalkeeper.x+3,y:goalkeeper.y-2};
  simpleState.customSteps=[
   [{id:defender.id,x:81,y:67,type:'move'}],
   [{id:'ball',x:81,y:67,type:'pass'}],
  ];
  goStep(0);
 };
 const choices=el('div','animation-shelf-choices');
 choices.append(create,example);
 banner.append(bannerText,choices);
 const title=el('h2','','Bibliothèque d’animations');title.id='animation-shelf-title';
 let filter='all';
 const chips=el('div','animation-shelf-filters');chips.setAttribute('role','group');chips.setAttribute('aria-label','Filtrer par phase');
 const count=el('p','hint animation-shelf-count'),list=el('div','animation-shelf-list');
 panel.append(banner,title,chips,count,list);
 document.querySelector('.terrain-simple-section').prepend(panel);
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
  chips.replaceChildren();
  for(const [key,label] of [['all','Toutes'],...Object.entries(phases),['',OTHER]]){
   const n=simpleLibrary.filter(e=>key==='all'||(e.phase||'')===key).length;
   const chip=el('button','animation-shelf-chip',label+' · '+n);chip.type='button';chip.classList.toggle('is-empty',!n);chip.setAttribute('aria-pressed',String(key===filter));
   chip.onclick=()=>{filter=key;paint();};chips.append(chip);
  }
  const rows=simpleLibrary.filter(e=>filter==='all'||(e.phase||'')===filter);
  count.textContent=simpleLibrary.length?rows.length+' animation'+(rows.length>1?'s':'')+(filter==='all'?'':' dans cette phase'):'';
  list.replaceChildren();
  for(const entry of rows){
   const row=el('article','animation-shelf-row'),name=el('strong','',entry.title),select=el('select');
   row.dataset.phase=entry.phase||'other';
   if(entry.id===simpleState.sequenceId){row.classList.add('is-open');name.append(el('span','animation-shelf-open',' · ouverte'));}
   select.append(...phaseOptions());select.value=entry.phase||'';select.setAttribute('aria-label','Phase · '+entry.title);select.onchange=()=>setPhase(entry,select);
   const edit=el('button','export','Modifier'),remove=el('button','export animation-shelf-delete','Supprimer');edit.type=remove.type='button';
   edit.setAttribute('aria-label','Modifier '+entry.title);remove.setAttribute('aria-label','Supprimer '+entry.title);
   // Déjà ouverte : pas de confirmation, on la montre simplement.
   edit.onclick=()=>{if(simpleState.sequenceId!==entry.id)pick(entry,'simple-sequence-open');if(simpleState.sequenceId===entry.id)setEditing(true);};
   remove.onclick=()=>pick(entry,'simple-sequence-delete');
   const actions=el('div','animation-shelf-actions');actions.append(edit,remove);
   row.append(name,select,actions);list.append(row);
  }
  if(!rows.length)list.append(el('p','hint',simpleLibrary.length?'Aucune animation dans cette phase.':'Aucune animation enregistrée. Créez-en une : elle servira dans toutes vos causeries.'));
 }
 // Le bouton existant reste accessible en plein écran et en vue normale.
 const opponents=$('simple-opponents');
 opponents.classList.add('animation-view-chip');
 document.querySelector('#simple-board .animation-controls').append(opponents);
 // Éditeur compact : la bibliothèque est la page d'arrivée, donc ni « Nouvelle animation », ni « Mes animations
 // enregistrées », ni PDF ici. Annuler / Rétablir / Réinitialiser rejoignent les outils de dessin.
 for(const button of document.querySelectorAll('#simple-board .tactic-compact-actions button'))if(/PDF|Lire/.test(button.textContent))button.hidden=true; // la lecture est au-dessus du terrain
 $('simple-sequence-save').textContent='Enregistrer';
 const board=$('simple-board'),layout=board.querySelector('.simple-layout');
 const controls=board.querySelector('.animation-controls');
 controls.classList.add('animation-playbar');
 controls.prepend(el('h3','animation-panel-title','Lecture'));
 layout.prepend(controls);
 const editTools=el('section','animation-edit-tools');
 editTools.setAttribute('aria-label','Outils d’animation');
 editTools.append(el('h3','animation-panel-title','Animer'));
 layout.append(editTools);
 const orientation=el('div','animation-orientation');
 orientation.setAttribute('role','group');
 orientation.setAttribute('aria-label','Orientation du terrain');
 for(const [label,landscape] of [['Portrait',false],['Paysage',true]]){
  const option=el('button','animation-view-chip',label);
  option.type='button';
  option.dataset.landscape=String(landscape);
  option.onclick=()=>{
   setView('full');
   setLandscape(landscape);
  };
  orientation.append(option);
 }
 const syncOrientation=()=>{
  const landscape=String(body.classList.contains('landscape-mode'));
  for(const button of orientation.children){
   button.setAttribute('aria-pressed',String(button.dataset.landscape===landscape));
  }
 };
 new MutationObserver(syncOrientation).observe(body,{attributes:true,attributeFilter:['class']});
 syncOrientation();
 controls.append(orientation);
 const tools=board.querySelector('.custom-sequence-tools');
 const advanced=el('details','animation-advanced'),advancedLabel=el('summary','','Outils de dessin et réglages');
 advanced.append(advancedLabel);
 controls.append(advanced);
 advanced.append(tools);
 function arrangeTools(){
  const history=document.querySelector('[data-terrain-history="simple"]');
  if(!history||controls.querySelector('.animation-edit-history'))return;
  const row=el('div','animation-edit-history');
  row.setAttribute('role','group');row.setAttribute('aria-label','Corriger l’animation');
  row.append(history);editTools.prepend(row);
 }
 arrangeTools();requestAnimationFrame(arrangeTools);
 $('custom-arrow').hidden=true;
 $('custom-help').hidden=true;
 const playback=el('div','animation-playback-options');
 controls.insertBefore($('animation-restart'),advanced);
 playback.append($('animation-step'),$('animation-speed').closest('label'),$('animation-status'),$('simple-reset'));
 advanced.append(playback);
 const timelineDock=el('nav','animation-timeline');
 timelineDock.setAttribute('aria-label','Frise des mouvements');
 editTools.before(timelineDock);
 const steps=el('div','animation-steps');
 steps.setAttribute('role','group');steps.setAttribute('aria-label','Construire la séquence');
 const guide=el('div','animation-guide');
 const stepHint=el('p','hint animation-steps-hint');
 const guideActions=el('div','animation-guide-actions');
 stepHint.setAttribute('aria-live','polite');
 guide.append(stepHint,guideActions);
 function goStep(index){$('simple-annotation-off')?.click();customArrowStep=index;customSelectStep(index);customTool='arrow';renderCustomTools();}
 // Supprimer l'étape choisie (la seule étape restante est simplement vidée).
 function deleteStep(){
  const i=simpleState.step;if(!confirm('Supprimer le mouvement '+(i+1)+' et ses trajectoires ?'))return;
  stopAnimation(true);
  if(simpleState.customSteps.length<=1)simpleState.customSteps[0]=[];else simpleState.customSteps.splice(i,1);
  goStep(Math.min(i,simpleState.customSteps.length-1));
 }
 function paintSteps(){
  const custom=simpleState.scenario==='custom';
  steps.hidden=guide.hidden=timelineDock.hidden=!custom;
  $('animation-play').disabled=custom&&!simpleState.customSteps.some(actions=>actions.length);
  if(!custom)return;
  const editingMove=customTool==='arrow';
  const timeline=simpleState.customSteps;
  const index=simpleState.step;
  const hasMoves=timeline[index].length>0;
  const next=editingMove?index+1:0;
  const nextExists=next<timeline.length;
  const chip=(label,onclick,cls='')=>{
   const button=el('button','animation-step-chip '+cls,label);
   button.type='button';
   button.onclick=onclick;
   return button;
  };
  const title=el('strong','animation-step-context',editingMove?'Mouvement '+(index+1):'Position de départ');
  stepHint.replaceChildren(title,document.createTextNode(editingMove
   ? hasMoves
     ? ' Tu peux aussi déplacer les autres joueurs qui bougent au même moment.'
     : ' Glisse un joueur ou le ballon vers sa destination.'
   : ' Place les joueurs et le ballon, puis choisis « Tracer le premier mouvement ».'));
  const advance=chip(!editingMove?'Tracer le premier mouvement':nextExists?'Voir le mouvement suivant →':'Ajouter la suite →',()=>{
   if(nextExists){goStep(next);return;}
   $('simple-annotation-off')?.click();
   $('custom-step-add').click();
   customArrowStep=simpleState.step;
  },'animation-step-add');
  advance.disabled=editingMove&&(next>=12||(!nextExists&&!hasMoves));
  const recentFocus=layout.contains(document.activeElement)?document.activeElement.dataset.moveKey:null;
  const navigation=el('div','animation-step-navigation');
  navigation.setAttribute('role','group');navigation.setAttribute('aria-label','Revenir dans la séquence');
  const start=chip('Départ',()=>$('custom-move').click());
  start.setAttribute('aria-pressed',String(!editingMove));start.dataset.moveKey='start';
  navigation.append(start);
  timeline.forEach((actions,i)=>{
   if(!editingMove&&timeline.length===1&&!actions.length)return;
   const move=chip('Mouvement '+(i+1),()=>goStep(i));
   move.dataset.moveKey=String(i);
   move.append(el('small','',actions.length?actions.length+' tracé'+(actions.length>1?'s':''):'À tracer'));
   move.setAttribute('aria-label','Mouvement '+(i+1));
   move.setAttribute('aria-pressed',String(editingMove&&index===i));
   navigation.append(move);
  });
  const clear=chip('Supprimer ce mouvement',deleteStep,'animation-step-clear');
  clear.disabled=!editingMove||(timeline.length===1&&!hasMoves);
  advance.dataset.moveKey='advance';
  const preview=chip('Voir le résultat',()=>$('animation-play').click(),'animation-guide-preview');
  preview.dataset.moveKey='preview';
  guideActions.replaceChildren();
  if(hasMoves)guideActions.append(preview);
  if(!editingMove||hasMoves||nextExists)guideActions.append(advance);
  steps.replaceChildren();timelineDock.replaceChildren();
  if(navigation.childElementCount>1)timelineDock.append(navigation);
  if(recentFocus)layout.querySelector('[data-move-key="'+recentFocus+'"]')?.focus({preventScroll:true});
  playback.querySelector('.animation-step-clear')?.remove();
  playback.append(clear);
 }
 const toolsBefore=renderCustomTools;
 renderCustomTools=function(...args){const value=toolsBefore.apply(this,args);paintSteps();return value;};
 // Une flèche tracée est enregistrée sans repeindre les outils : on remet la barre à jour (« Vider » cliquable tout de suite).
 const saveBeforeSteps=saveSimple;
 saveSimple=function(...args){const value=saveBeforeSteps.apply(this,args);paintSteps();return value;};
 editTools.append(steps);
 layout.insertBefore(guide,$('simple-pitch'));paintSteps();
 // Vue demi-terrain (CPA) dans l'éditeur en grand : le terrain est deux fois plus grand et on n'en montre qu'une moitié.
 const pitchEl=$('simple-pitch'),viewport=el('div','simple-pitch-viewport');pitchEl.before(viewport);viewport.append(pitchEl);
 const views=el('div','animation-views');views.setAttribute('role','group');views.setAttribute('aria-label','Vue du terrain');
 function setView(value){
  body.classList.toggle('animation-half',value!=='full');body.classList.toggle('animation-half-bottom',value==='bottom');
  for(const b of views.children)b.setAttribute('aria-pressed',String(b.dataset.view===value));
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 for(const [value,label] of [['full','Terrain entier'],['top','↑ Moitié haute · but adverse'],['bottom','↓ Moitié basse · notre but']]){
  const b=el('button','animation-view-chip',label);b.type='button';b.dataset.view=value;b.onclick=()=>setView(value);views.append(b);
 }
 advanced.append(views);setView('full');
 document.addEventListener('tactic-fs-closed',()=>{setView('full');advanced.open=false;});
 // « Fermer les zones » retiré : rappuyer sur l'outil de zone actif l'éteint (Placement et Flèches l'éteignent aussi).
 const zoneBox=document.querySelector('#simple-board .simple-annotation-box');
 if(zoneBox){
  controls.insertBefore(zoneBox,advanced);
  const drawBar=zoneBox.querySelector('.pitch-annotation-tools');
  playback.append(drawBar.querySelector('.pitch-annotation-clear'));
 }

 zoneBox?.addEventListener('click',event=>{
  const tool=event.target.closest('.pitch-annotation-tool');
  if(tool?.classList.contains('active')&&zoneBox.classList.contains('active')){event.stopImmediatePropagation();$('simple-annotation-off').click();}
 },true);
 const savesBefore=renderSaves;
 renderSaves=function(...args){const value=savesBefore.apply(this,args);paint();return value;};
 syncPhase();syncNavigation();
});
