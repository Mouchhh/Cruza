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
 bannerText.append(el('p','eyebrow','ANIMATIONS TACTIQUES'),el('h1','','Créer une animation'),el('p','','Préparez-la une fois, réutilisez-la dans toutes vos causeries.'));
 const create=el('button','primary','+ Créer une animation');create.type='button';
 // Créer ouvre directement l'éditeur en grand (« Ouvrir en grand pour modifier »).
 create.onclick=()=>{$('tactical-animation-new').click();setEditing(true);$('simple-board').querySelector('.tactic-fs-open-button')?.click();};
 banner.append(bannerText,create);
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
 tools.hidden=true;
 function arrangeTools(){
  const history=document.querySelector('[data-terrain-history="simple"]');
  if(!history||controls.querySelector('.animation-edit-history')||document.querySelector('.sq-dock'))return;
  const row=el('div','animation-edit-history');
  row.setAttribute('role','group');row.setAttribute('aria-label','Corriger l’animation');
  row.append(history,$('simple-reset'));editTools.prepend(row);
 }
 arrangeTools();requestAnimationFrame(arrangeTools);
 $('custom-arrow').hidden=true;
 $('custom-help').hidden=true;
 const playback=el('div','animation-playback-options');
 controls.append($('animation-restart'));
 const reset=$('simple-reset');
 reset.textContent='Réinitialiser';
 playback.append($('animation-step'),$('animation-speed').closest('label'),$('animation-status'));
 const steps=el('div','animation-steps');
 steps.setAttribute('role','group');steps.setAttribute('aria-label','Construire la séquence');
 const stepHint=el('p','hint animation-steps-hint');
 stepHint.setAttribute('aria-live','polite');
 function goStep(index){$('simple-annotation-off')?.click();customArrowStep=index;customSelectStep(index);customTool='arrow';renderCustomTools();}
 // Supprimer l'étape choisie (la seule étape restante est simplement vidée).
 function deleteStep(){
  const i=simpleState.step;if(!confirm('Supprimer le mouvement '+(i+1)+' et ses trajectoires ?'))return;
  stopAnimation(true);
  if(simpleState.customSteps.length<=1)simpleState.customSteps[0]=[];else simpleState.customSteps.splice(i,1);
  goStep(Math.min(i,simpleState.customSteps.length-1));
 }
 function paintSteps(){
  const custom=simpleState.scenario==='custom';steps.hidden=stepHint.hidden=!custom;if(!custom)return;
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
  const advance=chip(!editingMove?'Tracer le premier mouvement':'＋',()=>{
   if(nextExists){goStep(next);return;}
   $('simple-annotation-off')?.click();
   $('custom-step-add').click();
   customArrowStep=simpleState.step;
  },'animation-step-add');
  advance.disabled=editingMove&&(next>=12||(!nextExists&&!hasMoves));
  if(editingMove){advance.classList.add('sq-dot','sq-plus');advance.setAttribute('aria-label','Ajouter un mouvement');}
  const recentFocus=steps.contains(document.activeElement)?document.activeElement.dataset.moveKey:null;
  const navigation=el('div','animation-step-navigation');
  navigation.setAttribute('role','group');navigation.setAttribute('aria-label','Revenir dans la séquence');
  const start=chip('Départ',()=>$('custom-move').click(),'sq-start');
  start.setAttribute('aria-pressed',String(!editingMove));start.dataset.moveKey='start';
  navigation.append(start);
  timeline.forEach((actions,i)=>{
   if(!editingMove&&timeline.length===1&&!actions.length)return;
   const move=chip(String(i+1),()=>goStep(i),'sq-dot');move.setAttribute('aria-label','Mouvement '+(i+1));
   move.dataset.moveKey=String(i);
   move.setAttribute('aria-pressed',String(editingMove&&index===i));
   const wrap=el('span','sq-dotwrap');wrap.append(move);
   if(editingMove&&index===i&&!(timeline.length===1&&!hasMoves)){const x=chip('✕',deleteStep,'sq-x');x.setAttribute('aria-label','Supprimer le mouvement '+(i+1));x.title='Supprimer ce mouvement';x.dataset.moveKey='delete';wrap.append(x);}
   navigation.append(wrap);
  });
    advance.dataset.moveKey='advance';
  const row=el('div','sq-timeline');row.append(navigation,advance);
  steps.replaceChildren(row);
  if(recentFocus)steps.querySelector('[data-move-key="'+recentFocus+'"]')?.focus({preventScroll:true});
 }
 const toolsBefore=renderCustomTools;
 renderCustomTools=function(...args){const value=toolsBefore.apply(this,args);paintSteps();return value;};
 // Une flèche tracée est enregistrée sans repeindre les outils : on remet la barre à jour (« Vider » cliquable tout de suite).
 const saveBeforeSteps=saveSimple;
 saveSimple=function(...args){const value=saveBeforeSteps.apply(this,args);paintSteps();return value;};
 editTools.append(steps,playback);
 layout.insertBefore(stepHint,$('simple-pitch'));paintSteps();
 // Vue demi-terrain (CPA) dans l'éditeur en grand : le terrain est deux fois plus grand et on n'en montre qu'une moitié.
 const pitchEl=$('simple-pitch'),viewport=el('div','simple-pitch-viewport');pitchEl.before(viewport);viewport.append(pitchEl);
 const viewLabel=el('label','animation-field-view','Vue du terrain');
 const view=el('select');
 view.setAttribute('aria-label','Vue du terrain');
 view.append(new Option('Terrain entier','full'),new Option('Moitié adverse','top'),new Option('Notre moitié','bottom'));
 viewLabel.append(view);
 controls.append(viewLabel);
 // Terrain entier = toujours en paysage ; une moitié de terrain = toujours en portrait. Plus de choix à faire.
 let savedLandscape=null;
 function applyOrientation(){
  if(!body.classList.contains('tactic-fs-open')||!body.classList.contains('simple-mode'))return;
  if(savedLandscape===null)savedLandscape=body.classList.contains('landscape-mode');
  const want=!body.classList.contains('animation-half');
  if(body.classList.contains('landscape-mode')!==want)setLandscape(want);
 }
 new MutationObserver(applyOrientation).observe(body,{attributes:true,attributeFilter:['class']});
 function setView(value){
  body.classList.toggle('animation-half',value!=='full');
  body.classList.toggle('animation-half-bottom',value==='bottom');
  view.value=value;
  applyOrientation();
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 view.onchange=()=>setView(view.value);
 setView('full');
 document.addEventListener('tactic-fs-closed',()=>{setView('full');if(savedLandscape!==null){setLandscape(savedLandscape);savedLandscape=null;}});
 // « Fermer les zones » retiré : rappuyer sur l'outil de zone actif l'éteint (Placement et Flèches l'éteignent aussi).
 const zoneBox=document.querySelector('#simple-board .simple-annotation-box');
 if(zoneBox){
  controls.insertBefore(zoneBox,viewLabel);
  const drawBar=zoneBox.querySelector('.pitch-annotation-tools');
  playback.append(drawBar.querySelector('.pitch-annotation-clear'));
 }

 zoneBox?.addEventListener('click',event=>{
  const tool=event.target.closest('.pitch-annotation-tool');
  if(tool?.classList.contains('active')&&zoneBox.classList.contains('active')){event.stopImmediatePropagation();$('simple-annotation-off').click();}
 },true);
 const savesBefore=renderSaves;
 renderSaves=function(...args){const value=savesBefore.apply(this,args);paint();return value;};
 // Éditeur en grand guidé, sans défilement : 1) Placement, 2) Séquencer, 3) Enregistrer.
 // Tout ce qui sert à l'étape en cours tient sous le terrain (« dock ») ; le reste s'ouvre à la demande.
 const wizard=el('div','animation-wizard');wizard.setAttribute('aria-live','polite');
 board.prepend(wizard);
 const mk=(tag,cls,text)=>el(tag,cls,text),btn=(label,cls,onclick)=>{const b=el('button',cls,label);b.type='button';if(onclick)b.onclick=onclick;return b;};
 const dock=mk('div','sq-dock');
 const ICONS={
  sliders:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  play:'<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause:'<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>',
  check:'<path d="M20 6 9 17l-5-5"/>'
 };
 const svg=name=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONS[name]+'</svg>';
 // Bouton rond : une icône, un mot dessous. On garde les vrais boutons (leurs actions et leur état « grisé »).
 function roundify(button,icon,label,extra=''){
  button.classList.remove('tool');button.classList.add('sq-tool');if(extra)button.classList.add(extra);
  button.replaceChildren();
  const ico=mk('span','sq-ico');ico.innerHTML=svg(icon);
  button.append(ico,mk('span','sq-lab',label));
  return button;
 }
 const toolRow=mk('div','sq-row sq-tools');
 const historyBox=document.querySelector('[data-terrain-history="simple"]');
 const [undoBtn,redoBtn]=historyBox.querySelectorAll('button');
 historyBox.classList.add('sq-hist');
 roundify(undoBtn,'undo','Annuler','sq-undo');undoBtn.setAttribute('aria-label','Annuler la dernière action');
 roundify(redoBtn,'redo','Rétablir','sq-redo');redoBtn.setAttribute('aria-label','Rétablir l’action annulée');
 const resetBtn=roundify($('simple-reset'),'reset','Remettre à zéro','sq-reset');resetBtn.setAttribute('aria-label','Remettre le terrain à zéro');
 const drawBtn=roundify(btn('','sq-draw sq-tray-button'),'pencil','Dessiner'),displayBtn=roundify(btn('','sq-display sq-tray-button'),'eye','Affichage'),playOptBtn=roundify(btn('','sq-playopt sq-tray-button'),'sliders','Lecture');
 // Un seul bouton Voir / Pause à la place de « Lire », « Pause » et « Ce mouvement ».
 const playBtn=btn('','sq-tool sq-playtoggle');
 const nativePlay=$('animation-play'),nativePause=$('animation-pause'),holder=mk('div','sq-native');holder.hidden=true;
 holder.append(nativePlay,nativePause,$('animation-step'),$('animation-status'));
 function paintPlay(){
  const running=!nativePause.disabled;
  playBtn.replaceChildren();const ico=mk('span','sq-ico');ico.innerHTML=svg(running?'pause':'play');
  playBtn.append(ico,mk('span','sq-lab',running?'Pause':'Voir'));
  playBtn.setAttribute('aria-label',running?'Mettre en pause':'Voir l’animation');
 }
 playBtn.onclick=()=>{if(!nativePause.disabled)nativePause.click();else nativePlay.click();};
 new MutationObserver(paintPlay).observe(nativePause,{attributes:true,attributeFilter:['disabled']});
 paintPlay();
 toolRow.append(historyBox,resetBtn,drawBtn,displayBtn,playOptBtn,playBtn);
 const wzBack=btn('','animation-wizard-back'),wzNext=btn('','animation-wizard-next'),nav=mk('div','sq-row sq-nav');
 nav.append(wzBack,wzNext);
 dock.append(steps,toolRow,nav,holder);
 viewport.after(dock);
 const rowPlay=playback;playback.hidden=true;
 // Fenêtres du bas : « Dessiner » (zones, passes) et « Affichage » (adversaires, orientation, vue, vitesse).
 function tray(title,cls,...nodes){
  const t=mk('section','sq-tray '+cls);t.hidden=true;t.setAttribute('aria-label',title);
  const head=mk('div','sq-tray-head');head.append(mk('strong','',title),btn('Fermer','export sq-tray-close',()=>openTray(null)));
  t.append(head,...nodes);board.append(t);return t;
 }
 const drawHint=mk('p','hint','Choisis un outil, puis trace une fois sur le terrain : ensuite tu peux de nouveau déplacer les joueurs.');
 const clearDraw=playback.querySelector('.pitch-annotation-clear')||zoneBox?.querySelector('.pitch-annotation-clear');
 const trayDraw=tray('Dessiner sur le terrain','sq-tray-draw',drawHint,...(zoneBox?[zoneBox]:[]));
 if(clearDraw){clearDraw.textContent='Effacer le dessin';zoneBox?.append(clearDraw);}
 const speedLabel=$('animation-speed').closest('label');
 const moveOnly=btn('▶ Voir seulement ce mouvement','export',()=>{openTray(null);$('animation-step').click();});
 const trayDisplay=tray('Affichage du terrain','sq-tray-display',$('simple-opponents'),viewLabel);
 const trayPlay=tray('Options de lecture','sq-tray-play',speedLabel,moveOnly,$('animation-restart'));
 $('animation-restart').textContent='↶ Revenir au départ';
 const trays=[trayDraw,trayDisplay,trayPlay];
 function openTray(which){
  for(const t of trays)t.hidden=t!==which;
  drawBtn.setAttribute('aria-expanded',String(which===trayDraw));displayBtn.setAttribute('aria-expanded',String(which===trayDisplay));playOptBtn.setAttribute('aria-expanded',String(which===trayPlay));
 }
 drawBtn.onclick=()=>openTray(trayDraw.hidden?trayDraw:null);
 displayBtn.onclick=()=>openTray(trayDisplay.hidden?trayDisplay:null);
 playOptBtn.onclick=()=>openTray(trayPlay.hidden?trayPlay:null);
 // Un outil choisi : la fenêtre se ferme pour laisser tracer.
 zoneBox?.addEventListener('click',event=>{if(event.target.closest('.pitch-annotation-tool'))setTimeout(()=>openTray(null),0);});
 if(zoneBox)new MutationObserver(()=>drawBtn.setAttribute('aria-pressed',String(zoneBox.classList.contains('active')))).observe(zoneBox,{attributes:true,attributeFilter:['class']});
 // Les anciennes barres sont vidées : on les masque.
 controls.classList.add('sq-gone');editTools.classList.add('sq-gone');
 const titles=['De quelle situation part-on ?','Que se passe-t-il ensuite ?','Comment s’appelle cette animation ?'];
 const subtitles=['Place les joueurs et le ballon comme au début de l’action.','','Donne-lui un nom et choisis sa phase de jeu.'];
 const backLabels=['','← Placement','← Séquencer'];
 const nextLabels=['C’est placé','Terminé','Enregistrer l’animation'];
 // Pastilles de phase (remplacent la liste déroulante sur la page Enregistrer).
 const chipsBox=mk('div','sq-phase-chips');chipsBox.setAttribute('role','radiogroup');chipsBox.setAttribute('aria-label','Phase de jeu');
 phaseLabel.after(chipsBox);
 function paintPhaseChips(){
  chipsBox.replaceChildren();
  for(const [key,label] of [...Object.entries(phases),['',OTHER]]){
   const c=btn(label.replace(/^Animation /,'').replace(/^./,m=>m.toUpperCase()).replace(/^Transition /,'Trans. ').replace(/^Autre.*/,'Autre'),'sq-phase-chip',()=>{phase.value=key;phase.dispatchEvent(new Event('change',{bubbles:true}));paintPhaseChips();});
   c.setAttribute('role','radio');c.setAttribute('aria-checked',String(phase.value===key));chipsBox.append(c);
  }
 }
 let stage=2;
 function setStage(n){
  stage=n;openTray(null);
  for(const c of ['wz-1','wz-2','wz-3'])board.classList.remove(c);board.classList.add('wz-'+n);
  wizard.replaceChildren(mk('small','','Étape '+n+' sur 3'),mk('strong','',titles[n-1]));
  if(subtitles[n-1])wizard.append(mk('span','sq-sub',subtitles[n-1]));
  const bars=mk('span','sq-progress');for(let k=1;k<=3;k++)bars.append(mk('i',k<=n?'on':''));wizard.append(bars);
  wzBack.hidden=n===1;wzBack.textContent=backLabels[n-1];
  wzNext.replaceChildren();{const ci=mk('span','sq-ico-inline');ci.innerHTML=svg('check');wzNext.append(ci);}wzNext.append(document.createTextNode(nextLabels[n-1]));
  if(n===3)paintPhaseChips();
  if(n===1)$('custom-move').click();
  else if(n===2&&customTool!=='arrow'&&simpleState.customSteps?.length)goStep(Math.min(Math.max(customArrowStep||0,0),simpleState.customSteps.length-1));
  if(n===3){stopAnimation(true);requestAnimationFrame(()=>$('simple-sequence-name').focus({preventScroll:true}));}
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 wzBack.onclick=()=>setStage(stage-1);
wzNext.onclick=()=>{
  if(stage<3)return setStage(stage+1);
  $('simple-sequence-save').click();
  // Une fois enregistrée, on revient à l'accueil des animations (la liste), pas à une page de plus.
  if(simpleState.sequenceId){window.tacticFullscreen?.close();setEditing(false);}
 };
 // À l'ouverture en grand : une nouvelle animation commence par le placement ; une animation déjà faite, par le séquençage.
 let wasOpen=false;
 new MutationObserver(()=>{
  const now=body.classList.contains('tactic-fs-open')&&body.classList.contains('simple-mode');
  if(now&&!wasOpen){const filled=!!simpleState.sequenceId||simpleState.customSteps?.some(a=>a.length);setStage(filled?2:1);}
  wasOpen=now;
 }).observe(body,{attributes:true,attributeFilter:['class']});

 // Le terrain prend toute la hauteur laissée par le reste (titre, boutons) : mesurée, pas devinée.
 const fitItems=()=>[wizard,board.querySelector(':scope>.simple-library-panel'),stepHint,viewport,dock];
 function fitPitch(){
  if(!board.classList.contains('tactic-fs'))return;
  const wide=board.classList.contains('wz-3')&&matchMedia('(min-width:640px)').matches;
  const shown=fitItems().filter(e=>e&&e.getClientRects().length&&e!==viewport&&!(wide&&e.classList.contains('simple-library-panel')));
  const count=shown.length+1;
  const used=shown.reduce((sum,e)=>sum+e.offsetHeight,0)+10*(count-1)+6;
  board.style.setProperty('--sq-extra',used+'px');
 }
 const fitObserver=new ResizeObserver(fitPitch);
 for(const e of fitItems())if(e&&e!==viewport)fitObserver.observe(e);
 window.addEventListener('resize',fitPitch);
 new MutationObserver(()=>requestAnimationFrame(fitPitch)).observe(board,{attributes:true,attributeFilter:['class']});
 // Un dessin terminé : on repasse tout de suite en « déplacer les joueurs » (la gomme reste active pour effacer plusieurs tracés).
 const countDrawings=()=>Object.values(simpleState.annotations||{}).reduce((n,list)=>n+(Array.isArray(list)?list.length:0),0);
 let drawings=countDrawings();
 const renderBeforeDrawing=renderSimple;
 renderSimple=function(...args){
  const value=renderBeforeDrawing.apply(this,args);
  const now=countDrawings();
  if(now>drawings&&zoneBox?.classList.contains('active'))$('simple-annotation-off')?.click();
  drawings=now;
  return value;
 };
 setStage(2);
 syncPhase();syncNavigation();
});
