// Parcours de préparation : mêmes champs, mêmes documents et mêmes sauvegardes.
document.addEventListener('DOMContentLoaded',()=>{
 const root=$('training-space'),heading=root.querySelector('.reports-heading'),layout=root.querySelector('.training-layout'),catalogue=layout.querySelector('.training-catalogue'),group=$('training-team').closest('section'),choice=root.querySelector('.training-creation-choice'),themes=$('training-themes').closest('section'),local=root.querySelector('.local-coach'),advanced=root.querySelector('.manual-ai-advanced'),references=root.querySelector('.training-references'),library=root.querySelector('.report-library'),status=$('training-status'),week=$('training-week'),title=$('training-title').closest('label');
 const libraryHint=status.nextElementSibling;
 const toolbar=el('div','training-workspace-tabs');toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Espace séances');
 const prepare=el('button','active','Préparer ma séance'),saved=el('button','','Mes séances');prepare.id='training-prepare-tab';saved.id='training-library-tab';prepare.type=saved.type='button';toolbar.append(prepare,saved);heading.after(toolbar);
 const navigation=el('nav','training-progress');navigation.setAttribute('aria-label','Étapes de préparation');toolbar.after(navigation);
 const definitions=[['Mon équipe','Le cadre de votre séance','Votre équipe, le nom de votre fiche et les repères habituels du groupe.'],['Mon intention','Comment préparer votre séance ?','Choisissez votre méthode, votre intention de jeu et sa sous-partie.'],['Le rendez-vous','Le groupe et le rendez-vous','Fixez la date, les présents, l’espace et votre objectif personnalisé.'],['Le déroulé','Construisez votre séance','Ajoutez vos exercices, puis ajustez leur ordre et leur durée.']];
 const pages=definitions.map(([name,headingText,description],index)=>{const page=el('section','training-step');page.id='training-step-'+index;page.setAttribute('aria-labelledby','training-step-title-'+index);const head=el('div','training-step-heading');head.append(el('span','eyebrow','ÉTAPE '+(index+1)+' SUR 4'),el('h2','',headingText),el('p','',description));head.querySelector('h2').id='training-step-title-'+index;page.append(head);root.append(page);const button=el('button','');button.type='button';button.id='training-step-link-'+index;button.append(el('span','training-step-number',String(index+1)),el('span','',name));button.setAttribute('aria-controls',page.id);button.onclick=()=>navigate(index,index>step);navigation.append(button);return page;});
 const coach=el('div','training-current-coach');coach.append(el('span','','Éducateur'),el('strong','',''));pages[0].append(coach,title);const identity=el('section','report-panel'),identityFields=el('div','training-form');for(const key of ['team','category','duration','age','level','context','coaching-load'])identityFields.append($('training-'+key).closest('label'));identity.append(identityFields);pages[0].append(identity);
 pages[1].append(choice,themes);pages[2].append(week,group);group.querySelector('h2').hidden=true;const proposals=el('details','training-proposal-tools');proposals.id='training-proposal-tools';proposals.append(el('summary','','Besoin d’une proposition ? Ouvrir l’assistant de séance'),local,advanced);pages[3].append(proposals,layout,references);
 const libraryPage=el('section','training-library-page');libraryPage.id='training-library-page';libraryPage.hidden=true;const libraryHead=el('div','training-step-heading');libraryHead.append(el('h2','','Mes séances'),el('p','','Retrouvez vos séances par intention de jeu et sous-partie, comme vos exercices.'));const librarySearch=el('label','training-library-search','Rechercher une séance');const search=document.createElement('input');search.type='search';search.id='training-library-search';search.placeholder='Titre, objectif, équipe, exercice…';librarySearch.append(search);const list=el('div','training-saved-cards');list.id='training-saved-cards';const filters=el('div','training-session-filters'),themeLabel=el('label','bible-field','Intention de jeu'),themeFilter=el('select'),objectiveLabel=el('label','bible-field','Sous-partie'),objectiveFilter=el('select'),results=el('p','training-session-results');themeFilter.id='training-session-theme-filter';objectiveFilter.id='training-session-objective-filter';themeFilter.setAttribute('aria-label','Intention de jeu');objectiveFilter.setAttribute('aria-label','Sous-partie');themeFilter.append(new Option('Toutes les intentions de jeu',''));for(const [key,entry]of Object.entries(bmfCategories))themeFilter.append(new Option(entry.label,key));bmfSubcategorySelect(objectiveFilter);themeLabel.append(themeFilter);objectiveLabel.append(objectiveFilter);filters.append(themeLabel,objectiveLabel);results.setAttribute('role','status');libraryPage.append(libraryHead,librarySearch,filters,results,library,libraryHint,list);root.append(libraryPage);
 const footer=el('div','training-step-footer'),previous=el('button','export','← Précédent'),next=el('button','primary','Suivant →'),counter=el('span','');previous.id='training-previous';next.id='training-next';counter.id='training-step-counter';previous.type=next.type='button';footer.append(previous,counter,next);root.append(footer);root.append(status);
 const toggle=el('button','export training-catalogue-toggle','La Bible de l’éduc');toggle.type='button';toggle.id='training-catalogue-toggle';toggle.setAttribute('aria-controls','training-catalogue-drawer');toggle.setAttribute('aria-expanded','false');layout.querySelector('section>.section-heading').append(toggle);
 catalogue.id='training-catalogue-drawer';catalogue.hidden=true;const close=el('button','training-catalogue-close','← Ma séance');close.id='training-catalogue-close';close.type='button';close.setAttribute('aria-label','Replier la Bible de l’éduc');catalogue.prepend(close);layout.classList.add('training-drawer-layout');
 const catalogueActions=el('div','training-catalogue-actions'),customButton=$('training-custom-add'),customHome=el('span');customHome.hidden=true;customButton.before(customHome);catalogueActions.append(close);catalogue.prepend(catalogueActions);
 let step=0,libraryOpen=true,knownId=currentTraining.id,drawerOpen=false,standalone=false;
 const exercisesPage=el('section','training-exercises-page');exercisesPage.hidden=true;root.append(exercisesPage);
 const createSession=el('button','primary','Créer ma séance');createSession.id='training-create-session';createSession.type='button';libraryHead.append(createSession);
 const guidedSession=el('button','export','Préparation guidée');
 guidedSession.type='button';libraryHead.append(guidedSession);
 const resume=el('button','export','Reprendre mon brouillon');resume.id='training-resume-session';resume.type='button';resume.onclick=()=>navigate(currentTraining.blocks.length?3:0);libraryHead.append(resume);
 const resumeBible=el('button','export','Voir ma séance en cours');resumeBible.id='training-exercises-resume';resumeBible.type='button';resumeBible.onclick=()=>navigate(currentTraining.blocks.length?3:0);catalogueActions.append(resumeBible);
 function startSession(direct){
  const next=newTraining();
  if(typeof workspaceReplaceDraft==='function'&&!workspaceReplaceDraft('training',next))return;
  navigate(direct?3:0);
  if(direct)drawer(true);
 }
 createSession.textContent='Composer une séance';
 createSession.onclick=()=>startSession(true);
 guidedSession.onclick=()=>startSession(false);
 const composer=el('div','training-composer-summary');
 const composerTitle=el('strong'),composerCount=el('span'),composerTime=el('meter'),composerDetails=el('span');
 composerTime.setAttribute('aria-label','Durée remplie');
 composerDetails.setAttribute('role','status');
 composer.append(composerTitle,composerCount,composerTime,composerDetails);
 const composerActions=el('div','training-composer-actions');
 const composerFrame=el('button','export','Cadre de la séance');
 const composerSave=el('button','primary','Enregistrer la séance');
 composerFrame.type=composerSave.type='button';
 composerFrame.onclick=()=>{drawer(false);navigate(0);};
 composerSave.onclick=()=>$('training-save').click();
 composerActions.append(composerFrame,composerSave);
 composer.append(composerActions);
 const quick=el('details','training-composer-quick');
 const quickForm=el('form','training-composer-quick-form');
 const quickName=el('input'),quickMinutes=el('input'),quickSave=el('button','primary','Ajouter au déroulé');
 quickName.required=true;quickName.maxLength=100;
 quickMinutes.type='number';quickMinutes.required=true;quickMinutes.min=1;quickMinutes.max=120;quickMinutes.defaultValue=15;
 quickSave.type='submit';
 for(const [text,input] of [['Nom du bloc',quickName],['Durée en minutes',quickMinutes]]){
  const label=el('label','',text);label.append(input);quickForm.append(label);
 }
 quickForm.append(quickSave);
 quick.append(el('summary','','Ajouter un bloc libre'),quickForm);
 composer.append(quick);
 quickForm.onsubmit=event=>{
  event.preventDefault();
  const title=quickName.value.trim();
  if(!title){quickName.focus();return;}
  if(currentTraining.blocks.length>=20){notify('20 blocs maximum.');return;}
  const bounds=bibleAvailable(currentTraining);
  const custom=Object.fromEntries(Object.keys(customTrainingLabels).map(key=>[key,'']));
  Object.assign(custom,{title,kind:'game',width:Math.min(68,bounds.width),length:Math.min(105,bounds.length)});
  const block={id:crypto.randomUUID(),exerciseId:'custom',duration:Number(quickMinutes.value),custom,notes:''};
  if(trainingCommitBlocks(blocks=>blocks.push(block))){
   quickForm.reset();
   quick.open=false;
   quick.querySelector('summary').focus();
  }
 };
 layout.before(composer);
 function restoreCatalogue(){if(standalone){layout.append(catalogue);standalone=false;exercisesPage.hidden=true;}}
 function openExercises(){restoreCatalogue();libraryOpen=false;step=3;drawer(true);standalone=true;exercisesPage.append(catalogue);refresh();}

 function scroll(){if(!document.body.classList.contains('training-mode'))return;if(window.workspaceFraming){workspaceFraming.request({scope:'sub'});return;}if(matchMedia('(min-width:1000px) and (min-height:650px)').matches){pages[step].scrollTop=0;window.scrollTo({top:0,behavior:'instant'});return;}navigation.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 function drawer(on,focus=false){if(on){catalogueActions.append(customButton);if($('training-personal-exercises'))catalogueActions.append($('training-personal-exercises'));renderTrainingCatalogue();}else{customHome.after(customButton);if($('training-personal-exercises'))customButton.after($('training-personal-exercises'));}drawerOpen=on;catalogue.hidden=!on;layout.classList.toggle('catalogue-open',on);toggle.setAttribute('aria-expanded',String(on));toggle.textContent=on?'Masquer la bibliothèque':'Ajouter des exercices';if(focus&&on){if(matchMedia('(min-width:800px) and (pointer:fine)').matches)$('training-search').focus({preventScroll:true});else close.focus({preventScroll:true});}refresh();}
 function refresh(){
  pages.forEach((page,index)=>page.hidden=standalone||libraryOpen||index!==step);libraryPage.hidden=!libraryOpen;exercisesPage.hidden=!standalone;navigation.hidden=libraryOpen||standalone;footer.hidden=libraryOpen||standalone;root.classList.toggle('training-exercises-open',standalone);root.classList.toggle('training-library-open',libraryOpen);resumeBible.textContent='Ma séance en cours · '+currentTraining.blocks.length+' exercice(s)';customButton.textContent='Créer mon exercice';customButton.classList.toggle('primary',!standalone);customButton.classList.toggle('export',standalone);heading.querySelector('h1,h2,h3').textContent=standalone?'Exercices · La Bible':libraryOpen?'Mes séances':'Créer ma séance';
  [...navigation.children].forEach((button,index)=>{button.classList.toggle('active',index===step);button.classList.toggle('completed',index<step);if(index===step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
  const browsing=drawerOpen&&!libraryOpen&&step===3,bibleTab=$('training-bible-tab');if(bibleTab){bibleTab.classList.toggle('active',browsing);bibleTab.setAttribute('aria-pressed',String(browsing));}prepare.classList.toggle('active',!libraryOpen&&!browsing);saved.classList.toggle('active',libraryOpen);prepare.setAttribute('aria-pressed',String(!libraryOpen&&!browsing));saved.setAttribute('aria-pressed',String(libraryOpen));saved.textContent='Séances · '+trainingLibrary.length;if(bibleTab)bibleTab.textContent='Exercices';prepare.hidden=true;
  paintComposer();
  previous.disabled=step===0;counter.textContent='Étape '+(step+1)+' / 4';next.textContent=step===3?'Enregistrer la séance ✓':'Suivant →';coach.querySelector('strong').textContent=activeCoach.name;
 }
 function navigate(index,validate=false){restoreCatalogue();if(validate&&!applyTrainingForm()){notify('Vérifiez les informations de la séance avant de continuer.');return false;}step=Math.max(0,Math.min(3,index));libraryOpen=false;refresh();scroll();return true;}
 previous.onclick=()=>navigate(step-1);next.onclick=()=>{if(step===3){$('training-save').click();return;}navigate(step+1,true);};prepare.onclick=()=>{restoreCatalogue();drawer(false);libraryOpen=false;refresh();};saved.onclick=()=>{restoreCatalogue();drawer(false);libraryOpen=true;renderSaved();refresh();};
 toggle.onclick=()=>{restoreCatalogue();drawer(!drawerOpen,true);};close.onclick=()=>{restoreCatalogue();drawer(false);navigate(3);toggle.focus();};catalogue.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();drawer(false);toggle.focus();}});
 $('training-custom-catalogue').onclick=()=>{navigate(3);drawer(true,true);};
 let libraryCoachId=activeCoach.id;
 function renderSaved(){
  if(libraryCoachId!==activeCoach.id){libraryCoachId=activeCoach.id;search.value=themeFilter.value=objectiveFilter.value='';}
  if(!Object.hasOwn(bmfCategories,themeFilter.value))themeFilter.value='';bmfSubcategorySelect(objectiveFilter,themeFilter.value,objectiveFilter.value);objectiveLabel.hidden=false;
  const query=search.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();list.replaceChildren();const indexed=trainingLibrary.map(session=>({session,index:trainingSessionIndex(session)}));
  const sessions=indexed.filter(({session,index})=>(!window.trainingShelfFilter||window.trainingShelfFilter(session))&&index.text.includes(query)&&(!themeFilter.value||index.axes.includes(themeFilter.value))&&(!objectiveFilter.value||index.objectives.includes(objectiveFilter.value))).sort((a,b)=>(b.session.date+b.session.time).localeCompare(a.session.date+a.session.time));
  results.textContent=sessions.length+' séance'+(sessions.length===1?'':'s')+' trouvée'+(sessions.length===1?'':'s')+' sur '+trainingLibrary.length;
  if(!sessions.length){if(window.trainingShelfAfter?.(list,0))return;list.append(el('p','hint',trainingLibrary.length?'Aucune séance avec ces critères.':'Aucune séance enregistrée. Préparez votre première séance, puis enregistrez-la.'));if(trainingLibrary.length){const reset=el('button','export','Réinitialiser les filtres');reset.type='button';reset.onclick=()=>{themeFilter.value=objectiveFilter.value=search.value='';renderSaved();};list.append(reset);}return;}
  const sectors=new Map();for(const entry of sessions){const key=themeFilter.value?bmfCategoryLabel(themeFilter.value):entry.index.sector;if(!sectors.has(key))sectors.set(key,[]);sectors.get(key).push(entry);}
  for(const [sector,entries]of sectors){const section=el('section','training-session-sector'),heading=el('h3','',sector),count=el('span','',String(entries.length));heading.append(count);section.append(heading);
   for(const {session,index}of entries){const card=el('article','training-saved-card'),text=el('div');text.append(el('strong','',session.title||session.team),el('p','',(session.libraryOnly?'Non planifiée':new Date(session.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' · '+session.time)+' · '+session.team+' · '+session.duration+' min'));const tags=el('div','training-session-tags');for(const axis of index.axes){const tag=el('span','',bmfCategoryLabel(axis));tag.dataset.intention=axis;tags.append(tag);}for(const subpart of index.objectives)tags.append(el('span','',bmfObjectiveLabel(subpart)));text.append(tags);const goal=el('p','training-session-goal'),label=el('b','','Objectif · ');goal.append(label,document.createTextNode(index.objective));goal.title=index.objective;text.append(goal);card.dataset.sessionId=session.id;const open=el('button','export','Ouvrir');open.type='button';open.onclick=()=>loadTraining(session);card.append(text,open);const remove=el('button','export training-session-delete','Supprimer');remove.type='button';remove.onclick=()=>trainingDeleteSaved(session.id,card);card.append(remove);section.append(card);}list.append(section);
  }
  window.trainingShelfAfter?.(list,sessions.length);
 }
 themeFilter.onchange=()=>{objectiveFilter.value='';renderSaved();};objectiveFilter.onchange=()=>{const sub=bmfSubcategories[objectiveFilter.value];if(sub)themeFilter.value=sub.axis;renderSaved();};
 search.oninput=renderSaved;
 // Les erreurs révèlent leur étape avant que le navigateur place le focus.
 root.addEventListener('invalid',event=>{const index=pages.findIndex(page=>page.contains(event.target));if(index>=0){step=index;libraryOpen=false;refresh();}},true);
 for(const key of ['date','time','duration','players','keepers','age'])$('training-'+key).required=true;
 const sync=syncTrainingForm;syncTrainingForm=function(){sync();if(currentTraining.id!==knownId){knownId=currentTraining.id;step=0;libraryOpen=false;restoreCatalogue();drawer(false);}refresh();};
 function paintComposer(){
  const total=trainingTotal(),remaining=currentTraining.duration-total;
  composerTitle.textContent=currentTraining.title||'Séance sans titre';
  composerCount.textContent=total+' / '+currentTraining.duration+' min';
  composerTime.max=currentTraining.duration;composerTime.value=Math.min(total,currentTraining.duration);
  composer.dataset.over=String(remaining<0);
  composerDetails.textContent=remaining>0?remaining+' min à compléter':remaining<0?'Dépassement de '+(-remaining)+' min':'Durée prévue atteinte';
 }
 const beforeComposer=renderTrainingBlocks;
 renderTrainingBlocks=function(){beforeComposer();paintComposer();};
 paintComposer();
 const renderLibrary=renderTrainingLibrary;renderTrainingLibrary=function(){renderLibrary();renderSaved();refresh();};
 const load=loadTraining;loadTraining=function(session){const before=currentTraining;load(session);if(currentTraining!==before&&currentTraining.id===session.id)navigate(3);};
 const openExercise=openCustomTrainingExercise;openCustomTrainingExercise=function(block=null){openExercise(block);if($('custom-training-dialog').open){restoreCatalogue();step=3;libraryOpen=false;refresh();}};
 const manual=$('training-manual').onclick;$('training-manual').onclick=event=>{if(currentTraining.creationMode==='manual')return;const oldId=currentTraining.id,keepTitle=!currentTraining.blocks.length?$('training-title').value:null;manual(event);if(currentTraining.id!==oldId){if(keepTitle!==null){currentTraining.title=keepTitle;$('training-title').value=keepTitle;saveTrainingDraft();}navigate(1);}};
 // Les propositions aboutissent au déroulé uniquement si elles ont été acceptées.
 for(const id of ['training-generate','local-coach-use','manual-ai-apply']){let before;$(id).addEventListener('click',()=>{before=currentTraining.blocks;},true);$(id).addEventListener('click',()=>{if(currentTraining.blocks!==before)navigate(3);});}
 // Le coach peut toujours enregistrer, imprimer et quitter depuis chaque étape.
 renderSaved();drawer(false);refresh();
 $('view-training').addEventListener('click',event=>{if(event.isTrusted)saved.click();});
 window.trainingWizard={go:index=>navigate(index),openCatalogue:openExercises,openLibrary:()=>saved.click(),step:()=>step};
});
