function coachTeamSquadId(){
 const team=activeCoachTeam.id;
 const legacy=team==='unassigned'?'effectif-'+activeCoach.id:'effectif-'+team+'-'+activeCoach.id;
 // Document keys are already scoped to their owner. Keep previously valid IDs.
 return legacy.length<=100?legacy:'effectif-'+team;
}
// The directory is a typed composition-library document, so existing authenticated
// versioning, offline queue and owner isolation apply without a new database table.
// A profile has no shirt number: legacy numbers stay readable but each match chooses its own.
function squadOptionalText(v,max){return v===undefined||typeof v==='string'&&v.length<=max;}
function squadProfileShapeValid(p){return squadOptionalText(p.firstName,25)&&squadOptionalText(p.lastName,25)&&squadOptionalText(p.nickname,20)&&(p.license===undefined||typeof p.license==='string'&&/^[A-Za-z0-9 -]{0,20}$/.test(p.license))&&(p.positions===undefined||Array.isArray(p.positions)&&p.positions.length<=4&&p.positions.every(x=>typeof x==='string'&&x.trim().length>0&&x.length<=30)&&new Set(p.positions).size===p.positions.length);}
function squadPlayerPositions(p){if(Array.isArray(p?.positions))return p.positions.slice();return p?.position?[p.position]:[];}
function squadPositionsLabel(p){const list=squadPlayerPositions(p);return list.length?list.join(' · '):'Poste à préciser';}
function squadSplitName(p){if(!p)return {firstName:'',lastName:''};if(p.firstName!==undefined||p.lastName!==undefined)return {firstName:p.firstName||'',lastName:p.lastName||''};const words=String(p.name||'').trim().split(/\s+/).filter(Boolean);return {firstName:words[0]||'',lastName:words.slice(1).join(' ')};}
function squadIdentityName(player) {
 const {firstName,lastName}=squadSplitName(player);
 return (firstName+' '+lastName).normalize('NFKD').replace(/\p{M}/gu,'')
  .toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/ +/).sort();
}
function squadOneNameEdit(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)[a,b]=[b,a];
 let left=0,right=0,edits=0;
 while(left<a.length&&right<b.length){
  if(a[left]===b[right]){left++;right++;continue;}
  if(++edits>1)return false;
  if(a.length===b.length){
   if(a[left]===b[right+1]&&a[left+1]===b[right]){left+=2;right+=2;continue;}
   left++;
  }
  right++;
 }
 return edits+(b.length-right)<=1;
}
function squadIdentityCandidates(player,roster){
 const words=squadIdentityName(player);
 if(words.length<2)return [];
 const exact=[],near=[];
 for(const current of roster){
  if(current.id===player.id)continue;
  const other=squadIdentityName(current);
  if(other.length!==words.length)continue;
  const remaining=other.slice();
  const differences=words.filter(word=>{
   const index=remaining.indexOf(word);
   if(index<0)return true;
   remaining.splice(index,1);
   return false;
  });
  if(!differences.length)exact.push(current);
  else if(differences.length===1&&Math.min(differences[0].length,remaining[0].length)>=4&&squadOneNameEdit(differences[0],remaining[0]))near.push(current);
 }
 return exact.length?exact:near;
}
function squadDisplayName(p){return p?.nickname?.trim()||squadSplitName(p).firstName||p?.name||'';}
// Match numbers are free per composition; 1 is kept for the goalkeeper unless preferred.
function compositionFreeNumber(board,preferred){const used=new Set(board.players.map(p=>p.number));if(Number.isInteger(preferred)&&preferred>=1&&preferred<=99&&!used.has(preferred))return preferred;for(let n=2;n<=99;n++)if(!used.has(n))return n;return used.has(1)?99:1;}
function squadDirectoryValid(value){return value&&value.version===1&&Array.isArray(value.players)&&value.players.length<=100&&value.players.every(p=>p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=100&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=25&&(p.number===undefined||Number.isInteger(p.number)&&p.number>=1&&p.number<=99)&&squadProfileShapeValid(p)&&typeof p.photo==='string'&&p.photo.length<=100000&&(!p.photo||/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(p.photo))&&typeof p.position==='string'&&p.position.length<=30&&(p.primaryCategory===undefined||typeof p.primaryCategory==='string'&&p.primaryCategory.length<=30)&&(p.availability===undefined||['','Disponible','À confirmer','Indisponible'].includes(p.availability))&&(p.foot===undefined||['','Droit','Gauche','Les deux'].includes(p.foot)))&&new Set(value.players.map(p=>p.id)).size===value.players.length&&value.players.reduce((sum,p)=>sum+p.photo.length,0)<=4000000;}
const squadPreviousValid=valid;
valid=function(value){return squadPreviousValid(value)&&(value.squadDirectory===undefined||squadDirectoryValid(value.squadDirectory));};
function squadDocument(){return saves.find(s=>s.state.documentId===coachTeamSquadId()&&squadDirectoryValid(s.state.squadDirectory))?.state||saves.find(s=>squadDirectoryValid(s.state?.squadDirectory))?.state;}
function squadPlayers(){return squadDocument()?.squadDirectory.players||[];}
function squadSave(players){
 const directory={version:1,players};if(!squadDirectoryValid(directory))return notify('Vérifiez le nom, les postes et la photo des joueurs.'),false;
 const source=squadDocument()||getCompositionBoard(),snapshot={...structuredClone(source),documentId:squadDocument()?.documentId||coachTeamSquadId(),title:('Effectif · '+activeCoachTeam.label).slice(0,100),boardKind:'composition',notes:'',arrows:[],players:[],squadDirectory:structuredClone(directory)};delete snapshot.sourceCompositionId;delete snapshot.opponents;
 const next=[{date:new Date().toISOString(),state:snapshot},...saves.filter(s=>s.state.documentId!==snapshot.documentId)];
 if(!valid(snapshot))return notify('L’effectif ne peut pas être enregistré : vérifiez votre profil équipe.'),false;
 try{coachStorageSet('vestiaire-saves',JSON.stringify(next));saves=next;renderSaves();return true;}catch{return notify('Stockage indisponible : vos joueurs précédemment enregistrés sont conservés.'),false;}
}
function squadImportShared(directory){
 if(!squadDirectoryValid(directory))return false;
 const current=squadPlayers(),ids=new Set(current.map(player=>player.id));
 const licenseKey=player=>(player.license||'').replace(/[ -]/g,'').toUpperCase();
 const licenses=new Set(current.map(licenseKey).filter(Boolean));
 const additions=[];
 for(const player of directory.players){
  const license=licenseKey(player);
  if(ids.has(player.id)||license&&licenses.has(license))continue;
  additions.push(player);ids.add(player.id);if(license)licenses.add(license);
 }
 if(!additions.length){notify('Ces joueurs figurent déjà dans votre effectif.');return true;}
 if(current.length+additions.length>100){notify('L’import dépasserait la limite de 100 joueurs.');return false;}
 if(!confirm('Ajouter '+additions.length+' joueur(s) à « '+activeCoachTeam.label+' » ? Les fiches déjà présentes seront conservées.'))return false;
 if(!squadSave([...current,...additions]))return false;
 notify(additions.length+' joueur(s) ajouté(s) à Votre effectif.');
 return true;
}
const squadDialog=el('section','squad-page');squadDialog.hidden=true;squadDialog.id='coach-squad-dialog';squadDialog.setAttribute('aria-labelledby','coach-squad-title');
const squadHeading=el('div','section-heading'),squadTitle=el('h2','','Mes joueurs');squadTitle.id='coach-squad-title';squadHeading.append(squadTitle);
const squadInfo=el('p','hint'),squadTools=el('div','squad-tools'),squadSearch=el('input'),squadPosition=el('select'),squadNew=el('button','primary','+ Nouveau joueur');squadSearch.type='search';squadSearch.placeholder='Rechercher un joueur…';squadSearch.setAttribute('aria-label','Rechercher dans mes joueurs');squadPosition.setAttribute('aria-label','Filtrer mes joueurs par poste');const squadPositions=['Gardien','Défenseur','Milieu','Attaquant'];squadPosition.append(new Option('Tous les postes',''));squadPositions.forEach(p=>squadPosition.append(new Option(p,p)));squadPosition.append(new Option('Poste à préciser','__unassigned'));squadPosition.hidden=true;squadTools.append(squadSearch,squadPosition);squadHeading.append(squadNew);
const squadCategory=el('p','squad-category'),squadFilters=el('div','squad-position-filters');squadFilters.setAttribute('role','group');squadFilters.setAttribute('aria-label','Joueurs par poste');
const squadList=el('div','squad-list');squadList.setAttribute('aria-live','polite');squadDialog.append(squadCategory,squadHeading,squadInfo,squadFilters,squadTools,squadList);document.querySelector('main').append(squadDialog);
const squadButton=el('button','export squad-open','Mes joueurs enregistrés');squadButton.type='button';squadButton.id='coach-squad-open';$('roster').before(squadButton);squadButton.onclick=()=>openCoachSquad();
function openCoachSquad(){if(window.squadWorkspace&&!window.squadWorkspace.open())return;squadSearch.value='';squadPosition.value='';squadInfo.textContent='Effectif de '+activeCoach.name+' · joueurs, catégories et postes. Enregistré séparément de vos compositions.';squadRender();squadDialog.scrollTop=0;}
function squadPositionMatches(player,filter){if(!filter)return true;const list=squadPlayerPositions(player);return filter==='__unassigned'?!list.some(x=>squadPositions.includes(x)):list.includes(filter);}
function squadCardAvatar(player){const picture=avatar(player,'roster-avatar');if(!player.photo)picture.textContent=Array.from(player.name.trim())[0]?.toLocaleUpperCase('fr')||'?';return picture;}
function squadRender(){
 const all=squadPlayers(),unassigned=all.filter(p=>squadPositionMatches(p,'__unassigned')).length;const focused=squadFilters.contains(document.activeElement)?document.activeElement.dataset.position:null;squadFilters.replaceChildren();
 squadCategory.textContent='EFFECTIF'+(getCompositionBoard().category?' · '+getCompositionBoard().category:'');
 for(const [value,label,count]of [['','Tous',all.length],...squadPositions.map(position=>[position,position,all.filter(p=>squadPlayerPositions(p).includes(position)).length]),...(unassigned||squadPosition.value==='__unassigned'?[['__unassigned','Poste à préciser',unassigned]]:[])]){const button=el('button','',label+' · '+count);button.type='button';button.dataset.position=value;button.setAttribute('aria-pressed',String(squadPosition.value===value));button.onclick=()=>{squadPosition.value=value;squadRender();};squadFilters.append(button);if(focused===value)button.focus({preventScroll:true});}
 squadList.replaceChildren();const query=squadSearch.value.trim().toLocaleLowerCase('fr'),players=squadPlayers().filter(p=>(!query||(p.name+' '+(p.nickname||'')).toLocaleLowerCase('fr').includes(query))&&squadPositionMatches(p,squadPosition.value)).sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}));
 if(!players.length&&squadPlayers().length)squadList.append(el('p','hint','Aucun joueur ne correspond à cette recherche.'));
 if(!squadPlayers().length){
  const source=getCompositionBoard().players.filter(p=>(!query||p.name.toLocaleLowerCase('fr').includes(query))&&squadPositionMatches({position:p.number===1?'Gardien':''},squadPosition.value));
  squadList.append(el('h3','squad-source-heading','Joueurs de votre composition'),el('p','squad-composition-note','Créez une fiche pour enregistrer un joueur de la composition.'));
  for(const player of source){const row=el('article','squad-row squad-card squad-composition-row'),info=el('div','squad-player-info'),create=el('button','export','Créer sa fiche');create.type='button';create.setAttribute('aria-label','Créer la fiche de '+player.name);row.dataset.compositionPlayerId=player.id;info.append(el('strong','',player.name),el('small','','Composition actuelle · fiche à créer'));create.onclick=()=>squadEdit(null,{name:/^Joueur\s+\d+$/i.test(player.name.trim())?'':player.name,photo:player.photo||'',position:player.number===1?'Gardien':''});row.append(squadCardAvatar(player),info,create);squadList.append(row);}
 }
 for(const player of players){const row=el('article','squad-row squad-card');row.dataset.playerId=player.id;const info=el('div','squad-player-info');info.append(el('strong','',player.name+(player.nickname?' « '+player.nickname+' »':'')),el('small','', squadPositionsLabel(player)+(player.foot?' · '+(player.foot==='Les deux'?'deux pieds':'pied '+player.foot.toLocaleLowerCase('fr')):'')));// Carte simple : un seul bouton « Modifier » ; « Retirer » est en bas de la fiche, la compo se fait depuis Match.
const edit=el('button','export','Modifier');edit.type='button';edit.setAttribute('aria-label','Modifier '+player.name);edit.onclick=()=>squadEdit(player.id);const missing=[squadPlayerPositions(player).length?'':'poste',player.photo?'':'photo'].filter(Boolean);const actions=el('div','squad-row-actions');if(missing.length){const todo=el('button','squad-todo','À compléter : '+missing.join(' · '));todo.type='button';todo.setAttribute('aria-label','Compléter la fiche de '+player.name+' : '+missing.join(', '));todo.onclick=()=>squadEdit(player.id);actions.append(todo);}actions.append(edit);row.append(squadCardAvatar(player),info,actions);squadList.append(row);}
}
squadSearch.oninput=squadRender;squadPosition.onchange=squadRender;
const squadEditor=el('dialog','squad-editor');squadEditor.id='coach-squad-editor';const squadForm=el('form'),squadEditorHeading=el('div','section-heading'),squadEditorTitle=el('h2','','Nouveau joueur'),squadCancel=el('button','icon-button','×');squadCancel.type='button';squadCancel.setAttribute('aria-label','Fermer la fiche effectif');squadCancel.onclick=()=>squadEditor.close();squadEditorHeading.append(squadEditorTitle,squadCancel);squadForm.append(squadEditorHeading);
const squadProfile=squadPlayerForm({message:notify,onBusy:on=>{squadSubmit.disabled=on;}});squadForm.append(squadProfile.root);
const squadSubmit=el('button','primary','Enregistrer le joueur');squadSubmit.type='submit';squadForm.append(squadSubmit);const squadDelete=el('button','squad-remove','Retirer de mon effectif');squadDelete.type='button';squadDelete.onclick=()=>{const player=squadPlayers().find(p=>p.id===squadEditing);if(!player||!confirm('Retirer '+player.name+' de votre effectif ? Vos compositions enregistrées restent intactes.'))return;if(squadSave(squadPlayers().filter(p=>p.id!==player.id))){squadEditor.close();squadRender();notify('Joueur retiré de votre effectif.');}};squadForm.append(squadDelete);squadEditor.append(squadForm);document.body.append(squadEditor);
let squadEditing=null,squadBaseline=null;
function squadEdit(id=null,draft=null){const player=squadPlayers().find(p=>p.id===id);squadEditing=player?.id||null;squadBaseline=player?JSON.stringify(player):null;squadEditorTitle.textContent=player?'Modifier '+player.name:'Nouveau joueur';squadDelete.hidden=!player;squadProfile.fill(player||draft);squadSubmit.disabled=false;window.squadProfileFields?.fill(player);squadEditor.showModal();}
squadNew.onclick=()=>squadEdit();
squadForm.onsubmit=e=>{e.preventDefault();if(squadSubmit.disabled||squadProfile.busy())return;const problem=squadProfile.validate();if(problem)return notify(problem);const players=squadPlayers(),current=players.find(p=>p.id===squadEditing);if(squadEditing&&JSON.stringify(current)!==squadBaseline)return notify('Cette fiche a changé sur un autre appareil. Fermez puis rouvrez-la avant de modifier.');if(!squadEditing&&players.length>=100)return notify('100 joueurs maximum dans votre effectif.');
 // Spread the current record first: a legacy number and unrelated fields (bilans) are kept.
 const player={...current,id:squadEditing||crypto.randomUUID(),...squadProfile.value(),...(window.squadProfileFields?.value()||{})};
 if(!squadEditing){
  const matches=squadIdentityCandidates(player,players);
  if(matches.length){
   const names=matches.map(match=>match.name).join(', ');
   if(matches.length===1&&confirm('Fiche similaire trouvée : '+names+'. Ouvrir cette fiche pour garder son historique ?')){
    squadEditor.close();squadEdit(matches[0].id);return;
   }
   if(!confirm('Une fiche similaire existe : '+names+'. Créer quand même une fiche distincte ?'))return;
  }
 }
 if(squadSave(squadEditing?players.map(p=>p.id===squadEditing?player:p):[...players,player])){squadEditor.close();squadRender();notify('Joueur enregistré dans votre effectif.');}};
const squadPicker=el('dialog','squad-picker');squadPicker.id='coach-squad-picker';const squadPickHeading=el('div','section-heading'),squadPickTitle=el('h2','','Ajouter à la composition'),squadPickClose=el('button','icon-button','×');squadPickClose.type='button';squadPickClose.setAttribute('aria-label','Fermer le choix de place');squadPickClose.onclick=()=>squadPicker.close();squadPickHeading.append(squadPickTitle,squadPickClose);const squadSlotsLabel=el('label','report-field','Place dans la composition'),squadSlots=el('select');squadSlots.setAttribute('aria-label','Place dans la composition');squadSlotsLabel.append(squadSlots);const squadApply=el('button','primary','Ajouter à cette place'),squadPickInfo=el('p','hint');squadPicker.append(squadPickHeading,squadPickInfo,squadSlotsLabel,squadApply);document.body.append(squadPicker);let squadSelected=null,squadTargetBoard=null;
// One rule everywhere: a pion is this profile through its link, or (legacy, unlinked) through
// the profile id used as pion id, or the same name and photo.
function squadPionIsPlayer(pion,player){return pion.squadPlayerId===player.id||(!pion.squadPlayerId&&(pion.id===player.id||pion.name.toLocaleLowerCase('fr')===player.name.toLocaleLowerCase('fr')&&pion.photo===player.photo));}
function squadAlreadyOnBoard(board,player){return board.players.some(p=>squadPionIsPlayer(p,player));}
function squadChoose(id){const player=squadPlayers().find(p=>p.id===id);if(!player)return;squadTargetBoard=getCompositionBoard();if(squadAlreadyOnBoard(squadTargetBoard,player))return notify('Ce joueur est déjà dans votre composition.');squadSelected=id;squadPickTitle.textContent=player.name;squadPickInfo.textContent='Le joueur garde sa photo. Un remplacement conserve la position et le rôle du pion choisi ; vos plans de jeu restent indépendants.';squadSlots.replaceChildren();for(const p of squadTargetBoard.players)squadSlots.append(new Option('Remplacer '+p.name+' · N° '+p.number+(p.role==='sub'?' · Impacteur / Finisseur':''),p.id));if(squadTargetBoard.players.length<30)squadSlots.append(new Option('Ajouter aux Impacteurs / Finisseurs','__bench'));squadPicker.showModal();}
squadApply.onclick=()=>{const player=squadPlayers().find(p=>p.id===squadSelected),board=getCompositionBoard();if(!player||board!==squadTargetBoard)return notify('La composition a changé : choisissez de nouveau une place.');if(squadAlreadyOnBoard(board,player))return notify('Ce joueur est déjà dans la composition.');const next=structuredClone(board),fields={name:player.name,photo:player.photo,squadPlayerId:player.id};if(squadSlots.value==='__bench'){if(next.players.length>=30)return notify('30 joueurs maximum sur ce tableau.');next.players.push({id:crypto.randomUUID(),...fields,number:compositionFreeNumber(next),role:'sub',x:50,y:50});next.benchVisible=true;}else{const target=next.players.find(p=>p.id===squadSlots.value);if(!target)return notify('Cette place n’existe plus.');Object.assign(target,fields);}if(!valid(next))return notify('Vérifiez les informations de la composition.');
 // Store before replacing the in-memory board: a full disk must not lose the old draft.
 try{coachStorageSet('vestiaire-draft',JSON.stringify(next));}catch{return notify('La composition n’a pas été modifiée : stockage indisponible.');}
 compositionBoard=next;if(terrainBoardKind==='composition'){state=next;terrainKnownState=next;render();}squadPicker.close();workspaceNavigation.run('view-pitch');notify(player.name+' ajouté à la composition. Enregistrez la compo pour la partager.');};
// Remote library merges refresh only the list; never overwrite an educator's open form.
function squadLibraryChanged(){if(document.body.classList.contains('squad-mode'))squadRender();}

function squadReadOnly(payload){const root=el('article','report-document');root.append(el('h2','',payload.title),el('p','hint','Effectif enregistré · lecture seule'));for(const p of payload.squadDirectory.players){const row=el('div','squad-row');row.append(squadCardAvatar(p),el('span','',p.name+(squadPlayerPositions(p).length?' · '+squadPositionsLabel(p):'')+' · '+(p.primaryCategory||payload.teamContext?.category||payload.category||'Catégorie à préciser')));root.append(row);}return root;}

// Concurrent edits are reconciled per player. Distinct IDs are preserved; a
// conflicting version requires an explicit choice before any write is queued.
function squadResolveRemote(row){
 const local=structuredClone(squadPlayers()),baseline=JSON.stringify(local),remote=row.payload.squadDirectory.players,byId=new Map(local.map(p=>[p.id,p])),choices=[],combined=[],dialog=el('dialog','squad-dialog'),form=el('form');dialog.id='coach-squad-conflict';form.append(el('h2','','Réconcilier votre effectif'),el('p','hint','Les joueurs présents sur un seul appareil seront réunis. Pour chaque fiche différente, choisissez la version à garder. Aucune composition ne sera modifiée.'));
 const label=p=>p.name+(p.nickname?' « '+p.nickname+' »':'')+' · '+squadPositionsLabel(p)+(p.license?' · licence '+p.license:'');
 for(const p of remote){const own=byId.get(p.id);byId.delete(p.id);if(!own||JSON.stringify(own)===JSON.stringify(p)){combined.push(p);continue;}const section=el('section','squad-conflict-choice'),select=el('select');select.required=true;select.setAttribute('aria-label','Version de '+own.name);select.append(new Option('Choisir une version…',''),new Option('Cet appareil : '+label(own),'local'),new Option('Club : '+label(p),'remote'));section.append(el('strong','',own.name),select);if(own.photo!==p.photo){const photos=el('div','squad-row');photos.append(avatar(own,'roster-avatar'),el('span','','Cet appareil'),avatar(p,'roster-avatar'),el('span','','Club'));section.append(photos);}form.append(section);choices.push({select,own,remote:p});}
 combined.push(...byId.values());const actions=el('div','report-actions'),cancel=el('button','export','Annuler'),apply=el('button','primary','Réunir et partager');cancel.type='button';cancel.onclick=()=>dialog.close();apply.type='submit';actions.append(cancel,apply);form.append(actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.onsubmit=e=>{e.preventDefault();if(JSON.stringify(squadPlayers())!==baseline)return notify('Votre effectif a changé : fermez et rouvrez la résolution.');const players=[...combined,...choices.map(c=>c.select.value==='local'?c.own:c.remote)];if(!squadDirectoryValid({version:1,players}))return notify('La réunion dépasse les limites de l’effectif : retirez des joueurs avant de réessayer.');const pendingKey=clubNetworkPendingKey(row.kind,row.source_id),previous=localStorage.getItem(pendingKey),known=clubNetworkKnownVersion(row.kind,row.source_id);try{localStorage.removeItem(pendingKey);clubNetworkRememberVersion(row.kind,row.source_id,row.revision,row.id);if(!squadSave(players)){if(previous)localStorage.setItem(pendingKey,previous);clubNetworkRememberVersion(row.kind,row.source_id,known.revision,known.id);return;}}catch{if(previous)localStorage.setItem(pendingKey,previous);notify('La résolution n’a pas pu être enregistrée. Réessayez.');return;}dialog.close();openCoachSquad();notify('Effectif réuni sur cet appareil ; partage en cours.');};dialog.showModal();
}

const squadAgendaButton=el('button','export','Mes joueurs');squadAgendaButton.id='coach-agenda-squad';squadAgendaButton.type='button';squadAgendaButton.onclick=openCoachSquad;$('coach-agenda-new').after(squadAgendaButton);
