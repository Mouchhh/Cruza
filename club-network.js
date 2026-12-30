// Espace partagé optionnel. Autorisations et contrôle des versions appliqués dans PostgreSQL.
const clubNetworkConfig=window.CLUB_CLOUD_CONFIG||{};
function clubNetworkConfigValid(c){
 if(!c||typeof c.url!=='string'||typeof c.publishableKey!=='string')return false;
 try{const u=new URL(c.url);if(u.protocol!=='https:'||!/^[-a-z0-9]+\.supabase\.co$/.test(u.hostname)||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)return false;}catch{return false;}
 const key=c.publishableKey;if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 try{const body=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return key.split('.').length===3&&body.role==='anon';}catch{return false;}
}
const clubNetworkReady=clubNetworkConfigValid(clubNetworkConfig);
const clubNetworkBase=clubNetworkReady?clubNetworkConfig.url.replace(/\/$/,''):'';
let clubNetworkSession=null,clubNetworkMember=null,clubNetworkMembers=[],clubNetworkRows=[],clubNetworkPreview=null,clubNetworkSources=[],clubNetworkRefreshPromise=null,clubNetworkGeneration=0,clubNetworkBusy=false,clubNetworkQueue=null,clubNetworkRetryAfter=0,clubNetworkFailures=0,clubNetworkSyncPromise=null,clubNetworkTimer=null,clubNetworkPageSize=50,clubNetworkCachedVersions=new Map();
const clubNetworkPresenceSession=crypto.randomUUID();
let clubNetworkPresenceState='loading',clubNetworkConnected=[],clubNetworkActivity=[],clubNetworkActivityState='loading',clubNetworkPresenceWriteState='loading';
const clubNetworkClubId=clubNetworkConfig.clubId||'';
const clubNetworkScope=clubNetworkBase+(clubNetworkClubId?'/'+clubNetworkClubId:'');
const clubNetworkCoachId=userId=>clubNetworkClubId?'mc-'+clubNetworkClubId+'-'+userId:'account-'+userId;
const clubNetworkSessionKey='vestiaire-private-session:'+clubNetworkScope;
const clubNetworkBindingKey='vestiaire-account-binding:'+clubNetworkScope;
const clubNetworkKinds={training:'Séance',report:'Rapport',composition:'Composition'};
const clubNetworkLocalMode=new URLSearchParams(location.search).get('mode')==='local';
let clubNetworkPrivateRequested=clubNetworkReady&&!clubNetworkLocalMode;
const clubSaveLocalErrors=new Set(),clubSaveLocalConflicts=new Set();
let clubSaveState={state:'pending',detail:'Vérification des documents enregistrés…',conflict:false};
function clubSaveStatus(state,detail,conflict=false){if(clubSaveLocalConflicts.size){state='error';conflict=true;detail='Une autre fenêtre a changé votre bibliothèque. Votre brouillon reste ouvert ; rechargez la page pour retrouver les enregistrements récents avant de réessayer.';}if(clubSaveLocalErrors.size&&state!=='error'){state='error';detail='Une sauvegarde locale ou sa mise en attente a échoué. Enregistrez à nouveau le document concerné ; le partage n’est pas confirmé.';}clubSaveState={state,detail,conflict};clubSaveRender();}
function clubSaveRender(){
 let root=$('club-save-indicator');
 if(!root){
  root=el('details','club-save-indicator');root.id='club-save-indicator';
  const summary=el('summary'),label=el('span');label.id='club-save-label';label.setAttribute('role','status');label.setAttribute('aria-live','polite');summary.append(label);
  const panel=el('div','club-save-panel'),detail=el('p');detail.id='club-save-detail';
  const retry=el('button','export','Réessayer');retry.id='club-save-retry';retry.type='button';retry.onclick=()=>{if(clubNetworkSyncPromise){clubSaveStatus('pending','Une synchronisation est déjà en cours. Le site attend la réponse de Supabase.');return;}clubSaveStatus('pending','Nouvelle tentative de synchronisation…');clubNetworkQueueSync({force:true});};
  const resolve=el('button','export','Voir le conflit');resolve.id='club-save-resolve';resolve.type='button';resolve.onclick=()=>{root.open=false;clubNetworkShowConflicts();};
  panel.append(el('strong','','Documents enregistrés'),detail,el('p','hint','Les brouillons restent sur cet appareil jusqu’au clic sur « Enregistrer ». Le partage est réservé aux éducateurs autorisés.'),retry,resolve);root.append(summary,panel);document.querySelector('.header-actions').prepend(root);
 }
 root.hidden=!clubNetworkBound();root.dataset.state=clubSaveState.state;
 const label={saved:clubNetworkClubId?'Synchronisé':'Enregistré et partagé',pending:'En attente',error:'Échec'}[clubSaveState.state];
 if($('club-save-label').textContent!==label)$('club-save-label').textContent=label;
 $('club-save-detail').textContent=clubSaveState.detail;
 $('club-save-retry').hidden=clubSaveState.state==='saved'||clubSaveState.conflict||[...clubSaveLocalErrors].some(key=>!key.startsWith('queue:'));
 $('club-save-resolve').hidden=!clubSaveState.conflict;
}
function clubNetworkStatus(message){for(const id of ['club-network-status','club-sync-status','club-network-list-status'])$(id).textContent=message;}
function clubNetworkShowConflicts(){
 if(!clubNetworkBound())return;
 $('club-sync-conflicts')?.remove();
 const owner=clubNetworkSession.user.id,team=activeCoachTeam.id;
 const dialog=el('dialog','report-panel');dialog.id='club-sync-conflicts';
 dialog.style.cssText='width:min(760px,calc(100vw - 32px));max-height:85vh;overflow:auto;padding:24px;border:1px solid #cbd8ec;border-radius:18px;color:#0b192c;background:white';
 const heading=el('h2','','Documents en conflit');heading.id='club-sync-conflicts-title';dialog.setAttribute('aria-labelledby',heading.id);
 const close=el('button','export','Fermer');close.type='button';close.onclick=()=>dialog.close();
 dialog.append(heading,el('p','hint','Vos copies locales sont conservées. Consultez le document concerné avant de choisir la version à ouvrir.'));
 const jobs=clubNetworkPendingJobs().filter(job=>job.conflict);
 if(!jobs.length)dialog.append(el('p','','Aucun conflit en attente pour cette équipe.'));
 for(const job of jobs){
  const local=clubNetworkLibrary(job.kind).find(p=>clubNetworkPayloadId(job.kind,p)===job.id);
  const remote=clubNetworkRows.find(row=>row.owner_id===owner&&row.kind===job.kind&&row.source_id===job.id);
  const title=local?.title||remote?.title||clubNetworkKinds[job.kind];
  const card=el('section','report-panel'),actions=el('div','report-actions');
  card.append(el('h3','',title),el('p','hint',clubNetworkKinds[job.kind]+(remote?' · version partagée '+remote.revision:' · version partagée à actualiser')));
  const current=()=>clubNetworkBound()&&clubNetworkSession.user.id===owner&&activeCoachTeam.id===team&&clubNetworkPending(job.kind,job.id)?.stamp===job.stamp;
  if(local){
   const backup=el('button','export','Télécharger ma copie locale (.json)');backup.type='button';backup.onclick=()=>{if(!current())return;const payload=clubNetworkLibrary(job.kind).find(p=>clubNetworkPayloadId(job.kind,p)===job.id);if(!payload)return;mediaDownload(new Blob([JSON.stringify({kind:job.kind,payload},null,2)],{type:'application/json'}),'copie-locale-'+job.id.replace(/[^a-zA-Z0-9-]/g,'_')+'.json');};actions.append(backup);
  }
  if(remote){
   const preview=el('button','export','Consulter la version partagée');preview.type='button';preview.onclick=()=>{if(!current())return;dialog.close();clubNetworkRun(()=>clubNetworkOpen(remote,true));};actions.append(preview);
   // The existing own-document opener preserves differing drafts and unsent saves.
   // Special effectif/animation importers have their own resolution flows.
   if(local&&!local.squadDirectory&&!local.pionExplanation&&job.op==='save'){
    const open=el('button','primary','Ouvrir la version partagée');open.type='button';open.onclick=()=>{if(!current())return;dialog.close();clubNetworkRun(()=>clubNetworkOpen(remote));};actions.append(open);
    card.append(el('p','hint','La version partagée remplace ce document. Vos différences restent récupérables dans la récupération de secours, sans ajouter de doublon à la bibliothèque.'));
   }
  }
  card.append(actions);dialog.append(card);
 }
 dialog.append(close);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
}

function clubNetworkMessage(error){
 if(['QuotaExceededError','SecurityError'].includes(error?.name))return 'Le stockage de cet appareil est plein ou indisponible. Votre travail ouvert reste disponible ; libérez de l’espace puis réessayez.';
 if(error?.code==='local_queue_storage')return 'Le stockage de la file de partage est indisponible. Le journal local est conservé ; libérez de l’espace puis utilisez Réessayer.';
 if(error?.code==='local_library_conflict')return 'Une autre fenêtre a modifié votre bibliothèque. Votre brouillon reste conservé ; rechargez avant de réenregistrer.';
 if(error?.code==='local_save_interrupted')return 'Un enregistrement local a été interrompu. Ouvrez « Mon espace · agenda → Brouillons & récupération », récupérez les copies utiles puis enregistrez-les pour reprendre le partage.';
 if(error?.code==='document_invalid')return 'Le document à partager est introuvable ou invalide sur cet appareil. Ouvrez-le et enregistrez-le à nouveau.';
 if(['40001','PT409'].includes(error?.code))return 'Conflit de version : une autre version existe. Ouvrez « Travail du club » et récupérez votre version partagée avant de reporter vos changements. Rien n’a été écrasé.';
 if(error?.code==='invalid_credentials')return 'Adresse e-mail ou mot de passe incorrect. Réessayez ou utilisez « Mot de passe oublié ? ».';
 if(['user_already_exists','email_exists'].includes(error?.code))return 'Ce compte existe déjà. Connectez-vous ou utilisez « Mot de passe oublié ? ».';
 if(error?.code==='weak_password')return 'Choisissez un mot de passe plus solide, avec au moins 12 caractères, et évitez les mots de passe courants.';
 if(error?.code==='same_password')return 'Choisissez un mot de passe différent de l’ancien.';
 if(error?.code==='otp_expired')return 'Ce lien est expiré ou déjà utilisé. Demandez un nouveau lien.';
 if(['email_address_not_authorized','over_email_send_rate_limit'].includes(error?.code))return 'L’e-mail de confirmation n’a pas pu être envoyé. Réessayez plus tard ou contactez votre responsable.';
 if(error?.code==='signup_disabled')return 'Les inscriptions sont fermées. Contactez le responsable de Cruza.';
 if(error?.code==='PGRST202')return 'La mise à jour des inscriptions privées doit être installée par le responsable dans Supabase.';
 if(error?.status>=500)return 'Le service Supabase est indisponible — '+(error.diagnostic||('HTTP '+error.status))+'. Vérifiez l’état du projet dans Supabase puis réessayez. Vos données locales sont conservées.';
 if(error?.code==='network_unreachable'||error?.code==='request_timeout')return (error.code==='request_timeout'?'Le service de connexion ne répond pas dans le délai prévu':'Impossible de joindre le service de connexion')+' — '+error.diagnostic+'. Vérifiez votre accès Internet et l’état du projet Supabase. Vos données locales sont conservées.';
 if(error?.code==='invalid_response')return 'Le service a renvoyé une réponse illisible — '+error.diagnostic+'. Réessayez puis transmettez cette référence si le problème persiste.';
 if(error?.code==='signup_not_allowed'||error?.code==='unexpected_failure')return 'La création du compte a échoué. Si vous avez déjà un compte, connectez-vous. Sinon, réessayez ou contactez votre responsable.';
 if(error?.code==='email_not_confirmed')return 'Votre adresse doit être confirmée. Consultez votre messagerie ou contactez le responsable du club.';
 if(error?.status===401)return 'Connexion expirée. Reconnectez-vous ; vos brouillons locaux sont conservés.';
 if(error?.status===403||error?.code==='42501')return 'Ce compte n’est pas autorisé. Le responsable doit autoriser cette adresse dans le club.';
 if(error?.status===429)return 'Trop de demandes. Patientez avant de réessayer.';
 if(error?.status===400||error?.status===422){
  const reference=error?.diagnostic;
  return reference?'Demande refusée — '+reference+'. Transmettez cette référence au responsable du site.':'Demande refusée : vérifiez votre e-mail, votre mot de passe ou le document.';
 }
 return 'Connexion interrompue ou service indisponible. Les enregistrements locaux sont conservés ; la synchronisation réessaiera à la reconnexion.';
}
function clubNetworkLocalSaveMessage(error,key){
 const label=({'vestiaire-saves':'la bibliothèque des compositions','vestiaire-training-library':'la bibliothèque des séances','vestiaire-reports':'la bibliothèque des bilans','vestiaire-draft':'le brouillon de composition','vestiaire-training-draft':'le brouillon de séance','vestiaire-report-draft':'le brouillon de bilan'})[key]||'ce document';
 if(error?.name==='QuotaExceededError')return 'Le quota de stockage du navigateur est atteint pour '+label+'. Cette modification n’est pas enregistrée. Gardez l’onglet ouvert et exportez le document avant de gérer les copies locales. N’effacez pas les données du site.';
 if(error?.name==='SecurityError')return 'Le navigateur refuse le stockage de '+label+'. Cette modification n’est pas enregistrée. Vérifiez les autorisations de stockage du site ; gardez l’onglet ouvert.';
 if(error?.code)return clubNetworkMessage(error);
 const name=/^[A-Za-z]{1,40}$/.test(error?.name||'')?error.name:'Error';
 return 'Enregistrement local impossible pour '+label+' — local-302 / '+name+'. Gardez l’onglet ouvert et exportez le document. Transmettez cette référence pour identifier la cause.';
}

function clubNetworkError(message,status=0,code=''){const error=new Error(message);error.status=status;error.code=code;return error;}
async function clubNetworkRequest(path,{method='GET',body,auth=true,retry=true}={}){
 if(!clubNetworkReady)throw Error('Service non configuré.');
 const generation=clubNetworkGeneration;
 if(auth){if(!clubNetworkSession)throw clubNetworkError('Connexion requise',401);if(clubNetworkSession.expires_at*1000<Date.now()+30000)await clubNetworkRefreshSession();}
 const headers={apikey:clubNetworkConfig.publishableKey,'Content-Type':'application/json'};
 if(clubNetworkClubId&&path.startsWith('/rest/'))headers['x-cruza-club']=clubNetworkClubId;
 if(auth)headers.Authorization='Bearer '+clubNetworkSession.access_token;
 const endpoint=path.split('?')[0];
 const dataOperation=({'/rest/v1/club_documents':method==='GET'?'lecture des documents':'documents','/rest/v1/rpc/club_publish_document':'envoi du document','/rest/v1/rpc/club_remove_document':'suppression du document','/rest/v1/rpc/club_presence_ping':'présence des éducateurs','/rest/v1/rpc/club_connected_coaches':'liste des éducateurs connectés','/rest/v1/rpc/club_educator_activity':'activité des éducateurs','/rest/v1/rpc/club_reference_overview':'repères du club'})[endpoint]||'données du club';
 const operation=path.startsWith('/auth/v1/token?grant_type=password')?'identification':path.startsWith('/auth/')?'authentification':path.startsWith('/rest/v1/club_members?')?'profil du club':path.startsWith('/rest/')?dataOperation:'service';
 const diagnose=(error,label)=>{error.diagnostic='auth-181 / '+operation+' / '+label;return error;};
 let response,text;
 try{
  // Uploads can contain diagrams and player photos; reads retain a short timeout.
  const signal=AbortSignal.timeout(endpoint==='/rest/v1/rpc/club_publish_document'?90000:20000);
  response=await fetch(clubNetworkBase+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal});
  text=await response.text();
 }catch(cause){
  if(generation!==clubNetworkGeneration)throw Error('Session terminée.');
  const timeout=cause?.name==='TimeoutError';
  throw diagnose(clubNetworkError('Service injoignable',0,timeout?'request_timeout':'network_unreachable'),timeout?'délai dépassé':'réseau inaccessible');
 }
 if(generation!==clubNetworkGeneration)throw Error('Session terminée.');
 let result=null;try{result=text?JSON.parse(text):null;}catch{if(response.ok)throw diagnose(clubNetworkError('Réponse serveur invalide',response.status,'invalid_response'),'HTTP '+response.status+' / réponse illisible');}
 if(!response.ok){
  if(auth&&response.status===401&&retry){await clubNetworkRefreshSession();return clubNetworkRequest(path,{method,body,auth,retry:false});}
  // Auth versions use either error_code, textual code, or legacy OAuth error.
  // Keep diagnostics to a fixed operation label, HTTP status and machine code;
  // never display/log the response body, credentials or recovery URLs.
  let code=typeof result?.error_code==='string'?result.error_code:typeof result?.code==='string'?result.code:typeof result?.error==='string'?result.error:'';
  if(path.startsWith('/auth/')){
   const legacy=typeof result?.error_description==='string'?result.error_description:typeof result?.msg==='string'?result.msg:'';
   if(legacy==='Invalid login credentials')code='invalid_credentials';
   else if(legacy==='Email not confirmed')code='email_not_confirmed';
  }
  const error=clubNetworkError('Requête refusée',response.status,code);
  if(path==='/functions/v1/fff-standings'){if(Number.isInteger(result?.upstreamStatus)&&result.upstreamStatus>=100&&result.upstreamStatus<=599)error.upstreamStatus=result.upstreamStatus;if(typeof result?.reference==='string'&&/^[a-f0-9-]{36}$/.test(result.reference))error.reference=result.reference;}
  error.diagnostic='auth-181 / '+operation+' / HTTP '+response.status+' / '+(/^[a-zA-Z0-9_]{1,64}$/.test(code)?code:'sans code');
  throw error;
 }
 return result;
}
function clubNetworkPayloadValid(kind,payload){try{return kind==='training'?trainingValid(payload):kind==='report'?reportValid(payload):kind==='composition'?!!valid(payload)&&(!payload.pionExplanation||simpleExplanationValid(payload)):false;}catch{return false;}}
function clubNetworkSource(kind,payload){
 const id=kind==='composition'?payload.documentId:payload.id;
 if(!id||!clubNetworkPayloadValid(kind,payload))return null;
 const fallback=kind==='training'?payload.date+' · '+payload.team:kind==='report'?(payload.info.date||'Match')+' · '+payload.info.team+' / '+payload.info.opponent:payload.team+' · '+payload.formation;
 return {kind,id,title:((kind==='composition'&&!payload.squadDirectory&&!payload.pionExplanation&&payload.boardKind!=='plan'&&matchPreparationFilled(payload.matchPreparation)&&!payload.title?.startsWith('Causerie · ')?'Causerie · ':'')+(kind==='composition'&&payload.pionExplanation?'Explication · ':'')+(kind==='composition'&&payload.boardKind==='plan'&&!payload.title?.startsWith('Plan de jeu · ')?'Plan de jeu · ':'')+(payload.title?.trim()||fallback||clubNetworkKinds[kind])).slice(0,150),payload:coachTeamStamp(structuredClone(payload))};
}
function clubNetworkComposition(payload){
 if(payload.pionExplanation)return simpleExplanationPreview(payload);
 if(payload.squadDirectory&&typeof squadReadOnly==='function')return squadReadOnly(payload);
 const root=el('article','report-document');root.append(el('h2','',payload.title||payload.team),el('p','',payload.team+' · '+(payload.category||'')+' · '+payload.formation));
 const pitch=el('div','club-network-pitch');pitch.setAttribute('aria-label','Composition en lecture seule');
 for(const p of payload.players.filter(p=>p.role!=='sub')){const token=el('div','club-network-player');token.style.left=p.x+'%';token.style.top=p.y+'%';if(p.photo){const img=el('img');img.src=p.photo;img.alt='';token.append(img);}token.append(el('strong','',String(p.number)),el('span','',p.name));pitch.append(token);}if(pitch.children.length)root.append(pitch);else root.append(el('p','hint','Aucun joueur placé sur le terrain dans ce document.'));
 const bench=payload.players.filter(p=>p.role==='sub');if(bench.length)root.append(el('h3','','Impacteurs / Finisseurs'),el('p','',bench.map(p=>p.number+' · '+p.name).join(' / ')));
 if(matchPreparationFilled(payload.matchPreparation))root.append(matchPreparationDocument(payload.matchPreparation));root.append(el('p','',payload.notes));return root;
}
function clubNetworkStoreSession(session){
 if(!session||typeof session.access_token!=='string'||typeof session.refresh_token!=='string'||!session.user?.id)throw Error('Session invalide.');
 clubNetworkSession={access_token:session.access_token,refresh_token:session.refresh_token,expires_at:Number(session.expires_at)||Math.floor(Date.now()/1000)+Number(session.expires_in||3600),user:{id:session.user.id,email:session.user.email||''}};
 sessionStorage.setItem(clubNetworkSessionKey,JSON.stringify({session:clubNetworkSession}));
}
async function clubNetworkRefreshSession(){
 if(clubNetworkRefreshPromise)return clubNetworkRefreshPromise;
 if(!clubNetworkSession)throw clubNetworkError('Connexion requise',401);
 clubNetworkRefreshPromise=(async()=>{try{const session=await clubNetworkRequest('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:clubNetworkSession.refresh_token}});clubNetworkStoreSession(session);}catch(error){if(error.status===400||error.status===401||error.status===403)clubNetworkClear();throw error;}finally{clubNetworkRefreshPromise=null;}})();return clubNetworkRefreshPromise;
}
function clubNetworkBound(){return !!clubNetworkMember&&activeCoach.id===(clubNetworkMember.storageCoachId||clubNetworkCoachId(clubNetworkMember.user_id));}
function clubNetworkRenderState(){
 clubSaveRender();
 const bound=clubNetworkBound();document.documentElement.classList.toggle('club-private-request',clubNetworkPrivateRequested);document.documentElement.classList.toggle('club-authenticated',bound);document.body.classList.toggle('club-private-active',bound);
 $('club-auth-gate').hidden=!clubNetworkPrivateRequested||bound;$('club-network-setup').hidden=clubNetworkReady;$('club-network-connected').hidden=!bound;$('club-account-bar').hidden=!bound;$('club-connected').hidden=!bound;
 if(bound){renderCoachSelector();$('coach-profile').querySelector('p').textContent='Profil lié à votre compte. Consultez les autres éducateurs dans « Travail du club ».';$('club-account-name').textContent=clubNetworkMember.display_name;$('club-network-identity').textContent=clubNetworkMember.display_name;$('club-network-shortcut').textContent='Travail du club';clubNetworkRenderSources();}
 else $('club-network-shortcut').textContent='Connexion éducateurs';
 document.dispatchEvent(new Event('club-binding-changed'));
}
function clubNetworkClear(){
 $('workspace-recovery-dialog')?.close();
 $('club-sync-conflicts')?.close();
 clubSaveLocalErrors.clear();clubSaveLocalConflicts.clear();clubSaveState={state:'pending',detail:'Vérification des documents enregistrés…',conflict:false};if($('club-save-indicator'))$('club-save-indicator').hidden=true;
 clubNetworkRetryAfter=0;clubNetworkFailures=0;
 clubNetworkGeneration++;clearInterval(clubNetworkTimer);clubNetworkTimer=null;clubNetworkSession=null;clubNetworkMember=null;clubNetworkMembers=[];clubNetworkRows=[];clubNetworkPreview=null;clubNetworkSources=[];clubNetworkCachedVersions.clear();clubNetworkConnected=[];clubNetworkActivity=[];clubNetworkActivityState='loading';clubNetworkPresenceState='loading';clubNetworkPresenceWriteState='loading';if(typeof clubAccountClear==='function')clubAccountClear();$('club-connected-names').replaceChildren();$('club-connected-count').textContent='';$('club-connected-status').textContent='';
 sessionStorage.removeItem(clubNetworkSessionKey);sessionStorage.removeItem(clubNetworkBindingKey);
 $('club-network-preview').close();$('club-network-preview-content').replaceChildren();$('club-network-preview-title').textContent='';$('club-network-preview-author').textContent='';$('club-network-list').replaceChildren();$('club-network-source').replaceChildren();$('club-network-author').replaceChildren();$('club-account-name').textContent='';
 for(const id of ['club-network-password','club-network-old-password','club-network-new-password','club-network-confirm-password','club-signup-password','club-signup-confirm','club-signup-first-name','club-signup-last-name'])$(id).value='';
 clubNetworkRenderState();
}
function clubNetworkVersionKey(kind,id){return 'vestiaire-private-version:'+clubNetworkBase+':'+activeCoach.id+':'+kind+':'+id;}
function clubNetworkKnownVersion(kind,id){try{const v=JSON.parse(sessionStorage.getItem(clubNetworkVersionKey(kind,id))||'null');return v&&Number.isInteger(v.revision)&&v.revision>0&&typeof v.id==='string'?v:{revision:0,id:null};}catch{return {revision:0,id:null};}}
function clubNetworkRememberVersion(kind,id,revision,documentId=null){sessionStorage.setItem(clubNetworkVersionKey(kind,id),JSON.stringify({revision,id:documentId}));}
function clubNetworkLibrary(kind){return kind==='training'?trainingLibrary:kind==='report'?reportLibrary:saves.map(x=>x.state);}
function clubNetworkLibraryKey(kind){return kind==='training'?'vestiaire-training-library':kind==='report'?'vestiaire-reports':'vestiaire-saves';}
const clubNetworkOriginalStorageSet=coachStorageSet;
function clubNetworkSetLibrary(kind,list){
 list=list.filter(coachTeamOwns);
 const next=kind==='composition'?list.map(state=>({date:new Date().toISOString(),state})):list;
 clubNetworkOriginalStorageSet(clubNetworkLibraryKey(kind),JSON.stringify(next));clubSaveLocalErrors.delete(clubNetworkLibraryKey(kind));clubSaveLocalConflicts.delete(clubNetworkLibraryKey(kind));
 if(kind==='training'){trainingLibrary=next;renderTrainingLibrary();document.dispatchEvent(new Event('attendance-saved'));if(typeof playerStatsRefresh==='function')playerStatsRefresh();}else if(kind==='report'){reportLibrary=next;renderReportLibrary();if(typeof playerStatsRefresh==='function')playerStatsRefresh();}else{saves=next;renderSaves();renderSimpleLibrary();if(typeof squadLibraryChanged==='function')squadLibraryChanged();}
}
function clubNetworkPayloadId(kind,payload){return kind==='composition'?payload.documentId:payload.id;}
function clubNetworkPendingPrefix(){return coachStorageKey('vestiaire-cloud-pending:');}
function clubNetworkPendingKey(kind,id){return clubNetworkPendingPrefix()+kind+':'+id;}
function clubNetworkPendingJobs(){
 const jobs=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key.startsWith(clubNetworkPendingPrefix()))continue;try{const job=JSON.parse(localStorage.getItem(key));if(job&&Object.hasOwn(clubNetworkKinds,job.kind)&&typeof job.id==='string'&&['save','delete'].includes(job.op)&&typeof job.stamp==='string')jobs.push(job);}catch{}}
 return jobs.filter(job=>{if(job.teamId)return job.teamId===activeCoachTeam.id;try{const key=clubNetworkLibraryKey(job.kind),rows=JSON.parse(localStorage.getItem(coachTeamBaseKey(key))||'[]'),payload=rows.map(row=>job.kind==='composition'?row.state:row).find(row=>clubNetworkPayloadId(job.kind,row)===job.id);return payload?coachTeamOwns(payload):activeCoachTeam.id==='unassigned';}catch{return false;}});
}
function clubNetworkPending(kind,id){try{return JSON.parse(localStorage.getItem(clubNetworkPendingKey(kind,id))||'null');}catch{return null;}}
function clubNetworkMarkPending(kind,id,op,initialExpected=null,stamp=crypto.randomUUID()){
 const previous=clubNetworkPending(kind,id),expected=previous?.expected||initialExpected||clubNetworkKnownVersion(kind,id);
 localStorage.setItem(clubNetworkPendingKey(kind,id),JSON.stringify({kind,id,op,expected,stamp,teamId:activeCoachTeam.id,conflict:false}));
 clubSaveStatus('pending',navigator.onLine?'Enregistré sur cet appareil ; envoi au club en cours.':'Hors connexion : enregistrement conservé sur cet appareil, en attente de partage.');
}
// A write-ahead record survives a reload between library storage and outbox storage.
function clubNetworkSaveJournalKey(key){return coachStorageKey('vestiaire-save-journal:'+key);}
function clubNetworkEncodeJournal(key,value,jobs){
 if(value.length>8192&&typeof LZString!=='undefined'){
  const packed=LZString.compressToUTF16(value);
  if(packed.length<value.length)return JSON.stringify({key,value:packed,valueEncoding:'lz-utf16-v1',jobs});
 }
 return JSON.stringify({key,value,jobs});
}
function clubNetworkParseJournal(raw){
 const record=JSON.parse(raw);
 if(record?.valueEncoding){
  if(record.valueEncoding!=='lz-utf16-v1'||typeof record.value!=='string'||typeof LZString==='undefined')throw clubNetworkError('Journal à récupérer',0,'local_save_interrupted');
  const decoded=LZString.decompressFromUTF16(record.value);
  if(typeof decoded!=='string'||!decoded)throw clubNetworkError('Journal à récupérer',0,'local_save_interrupted');
  return {...record,value:decoded};
 }
 return record;
}
function clubNetworkSaveIntents(kind,previous,value){
 const unwrap=x=>kind==='composition'?x?.state:x,old=JSON.parse(previous||'[]').map(unwrap),next=JSON.parse(value).map(unwrap),oldMap=new Map(old.map(p=>[clubNetworkPayloadId(kind,p),JSON.stringify(p)])),ids=new Set(next.map(p=>clubNetworkPayloadId(kind,p))),jobs=[];
 for(const payload of next){const source=clubNetworkSource(kind,payload);if(!source)throw clubNetworkError('Document invalide',400,'document_invalid');if(oldMap.get(source.id)!==JSON.stringify(payload))jobs.push({kind,id:source.id,op:'save',stamp:crypto.randomUUID(),expected:clubNetworkPending(kind,source.id)?.expected||clubNetworkKnownVersion(kind,source.id)});}
 for(const payload of old){const id=clubNetworkPayloadId(kind,payload);if(id&&!ids.has(id))jobs.push({kind,id,op:'delete',stamp:crypto.randomUUID(),expected:clubNetworkPending(kind,id)?.expected||clubNetworkKnownVersion(kind,id)});}
 return jobs;
}
function clubNetworkRepairSaves(skipKey=''){
 for(const kind of Object.keys(clubNetworkKinds)){
  const key=clubNetworkLibraryKey(kind);if(key===skipKey)continue;const journalKey=clubNetworkSaveJournalKey(key),raw=localStorage.getItem(journalKey);if(!raw)continue;
  try{const record=clubNetworkParseJournal(raw);if(record?.key!==key||typeof record.value!=='string'||!Array.isArray(record.jobs)||!record.jobs.every(j=>j?.kind===kind&&typeof j.id==='string'&&j.id&&typeof j.stamp==='string'&&['save','delete'].includes(j.op)&&j.expected&&Number.isInteger(j.expected.revision)&&j.expected.revision>=0))throw Error('Journal invalide');
   if(coachStorageGet(key)!==record.value)throw clubNetworkError('Enregistrement interrompu',0,'local_save_interrupted');
   for(const job of record.jobs)if(clubNetworkPending(job.kind,job.id)?.stamp!==job.stamp)clubNetworkMarkPending(job.kind,job.id,job.op,job.expected,job.stamp);
   localStorage.removeItem(journalKey);clubSaveLocalErrors.delete('queue:'+key);
  }catch(error){clubSaveLocalErrors.add('queue:'+key);if(['QuotaExceededError','SecurityError'].includes(error.name))throw clubNetworkError('Stockage du partage indisponible',0,'local_queue_storage');if(!error.code)throw clubNetworkError('Journal à récupérer',0,'local_save_interrupted');throw error;}
 }
}
function clubNetworkRecoveryArchivePrefix(){return 'vestiaire-private-recovery:'+clubNetworkBase+':'+activeCoach.id+':team:'+activeCoachTeam.id+':';}
function clubNetworkRecoveryArchives(){
 const prefix=clubNetworkRecoveryArchivePrefix(),archives=[];
 for(let i=0;i<localStorage.length;i++){const archiveKey=localStorage.key(i);if(!archiveKey?.startsWith(prefix))continue;
  try{const stored=localStorage.getItem(archiveKey),entry=JSON.parse(stored),record=clubNetworkParseJournal(entry.raw);
   if(entry.version!==1||!Object.hasOwn(clubNetworkKinds,entry.kind)||entry.key!==clubNetworkLibraryKey(entry.kind)||record.key!==entry.key||typeof record.value!=='string'||!Array.isArray(record.jobs)||!Array.isArray(JSON.parse(record.value)))continue;
   archives.push({...entry,record,archiveKey,stored});
  }catch{}
 }
 return archives;
}
function clubNetworkArchiveInterruptedSave(key,raw){
 const record=clubNetworkParseJournal(raw),kind=Object.keys(clubNetworkKinds).find(k=>clubNetworkLibraryKey(k)===key);
 if(!kind||record?.key!==key||typeof record.value!=='string'||!Array.isArray(record.jobs)||!Array.isArray(JSON.parse(record.value)))throw clubNetworkError('Journal à récupérer',0,'local_save_interrupted');
 if(clubNetworkRecoveryArchives().some(entry=>entry.key===key&&entry.raw===raw))return;
 const entry={version:1,kind,key,at:new Date().toISOString(),raw};
 // L’archive doit être écrite AVANT le remplacement du journal. Un quota bloque l’écriture.
 localStorage.setItem(clubNetworkRecoveryArchivePrefix()+crypto.randomUUID(),JSON.stringify(entry));
}
// Automatic recovery snapshots are not documents in the working library.
function clubNetworkKeepRecoveryPayloads(kind,payloads){
 const key=clubNetworkLibraryKey(kind);
 for(const source of payloads){
  if(!clubNetworkPayloadValid(kind,source)||!coachTeamOwns(source))continue;
  const payload=structuredClone(source);
  payload.title=(payload.title||'').replace(/^Copie locale avant ouverture\s*·\s*/i,'');
  const id=clubNetworkPayloadId(kind,payload);
  const value=JSON.stringify(kind==='composition'?[{state:payload}]:[payload]);
  const jobs=[{kind,id,op:'save',stamp:'recovery:'+id,expected:{revision:0,id:null}}];
  clubNetworkArchiveInterruptedSave(key,clubNetworkEncodeJournal(key,value,jobs));
 }
}
function clubNetworkRetireLocalCopies(remoteRows){
 if(!clubNetworkBound()||!Array.isArray(remoteRows))return;
 for(const kind of Object.keys(clubNetworkKinds)){
  const list=clubNetworkLibrary(kind),copies=list.filter(payload=>{
   if(!clubNetworkPayloadValid(kind,payload)||!coachTeamOwns(payload)||!/^Copie locale avant ouverture\s*·/i.test(payload.title||'')||payload.squadDirectory||payload.pionExplanation)return false;
   const id=clubNetworkPayloadId(kind,payload);
   return !clubNetworkPending(kind,id)&&!remoteRows.some(row=>row.owner_id===clubNetworkSession.user.id&&row.kind===kind&&row.source_id===id);
  });
  if(!copies.length)continue;
  // Keep a recoverable snapshot before removing clutter. If storage refuses it,
  // leave the library intact; never publish a server deletion for this cleanup.
  try{
   clubNetworkKeepRecoveryPayloads(kind,copies);
   const ids=new Set(copies.map(payload=>clubNetworkPayloadId(kind,payload)));
   clubNetworkSetLibrary(kind,list.filter(payload=>!ids.has(clubNetworkPayloadId(kind,payload))));
  }catch{/* Existing copies remain available until recovery storage is usable. */}
 }
}
function clubNetworkPrepareRecovery(){
 // Déplacer tous les journaux interrompus vers leurs archives avant de reprendre
 // une bibliothèque : un journal d’un autre type ne doit pas bloquer la copie.
 for(const kind of Object.keys(clubNetworkKinds)){
  const key=clubNetworkLibraryKey(kind),journalKey=clubNetworkSaveJournalKey(key),raw=localStorage.getItem(journalKey);if(!raw)continue;
  const record=clubNetworkParseJournal(raw);if(coachStorageGet(key)===record.value)continue;
  clubNetworkArchiveInterruptedSave(key,raw);
  if(localStorage.getItem(journalKey)===raw)localStorage.removeItem(journalKey);
  clubSaveLocalErrors.delete('queue:'+key);
 }
}
function clubNetworkRecoveryCandidates(){
 const candidates=[],seen=new Set(),collect=(kind,record,at='')=>{try{
  if(!record||!Array.isArray(record.jobs))return;const list=JSON.parse(record.value).map(x=>kind==='composition'?x?.state:x);
  for(const job of record.jobs.filter(j=>j?.op==='save')){const payload=list.find(p=>clubNetworkPayloadId(kind,p)===job.id),signature=kind+':'+JSON.stringify(payload);
   if(clubNetworkPayloadValid(kind,payload)&&coachTeamOwns(payload)&&!payload.squadDirectory&&!seen.has(signature)){seen.add(signature);candidates.push({kind,payload,at});}}
 }catch{}};
 for(const kind of Object.keys(clubNetworkKinds)){try{collect(kind,clubNetworkParseJournal(localStorage.getItem(clubNetworkSaveJournalKey(clubNetworkLibraryKey(kind)))||'null'));}catch{}}
 // Older unscoped journals/archives remain read-only; offer only this team's payloads.
 for(const kind of Object.keys(clubNetworkKinds)){try{collect(kind,clubNetworkParseJournal(localStorage.getItem(coachTeamBaseKey('vestiaire-save-journal:'+clubNetworkLibraryKey(kind)))||'null'));}catch{}}
 const legacyPrefix='vestiaire-private-recovery:'+clubNetworkBase+':'+activeCoach.id+':';
 for(let n=0;n<localStorage.length;n++){const key=localStorage.key(n);if(!key?.startsWith(legacyPrefix)||key.startsWith(legacyPrefix+'team:'))continue;try{const entry=JSON.parse(localStorage.getItem(key));if(Object.hasOwn(clubNetworkKinds,entry.kind))collect(entry.kind,clubNetworkParseJournal(entry.raw),entry.at);}catch{}}
 for(const entry of clubNetworkRecoveryArchives())collect(entry.kind,entry.record,entry.at);
 return candidates;
}

function clubNetworkAuthor(id){return clubNetworkMembers.find(m=>m.user_id===id)?.display_name||'Éducateur du club';}
function clubNetworkRenderSources(){
 clubNetworkSources=[];for(const kind of Object.keys(clubNetworkKinds))for(const payload of clubNetworkLibrary(kind)){const source=clubNetworkSource(kind,payload);if(source)clubNetworkSources.push(source);}
 const select=$('club-network-source'),previous=select.value;select.replaceChildren();const empty=el('option','',clubNetworkSources.length?'Choisir un document enregistré…':'Enregistrez une séance, une composition ou un rapport');empty.value='';select.append(empty);
 clubNetworkSources.forEach((s,i)=>{const o=el('option','',(s.payload.squadDirectory?'Effectif':s.payload.pionExplanation?'Explication · pions':clubNetworkKinds[s.kind])+' · '+s.title);o.value=String(i);select.append(o);});if([...select.options].some(x=>x.value===previous))select.value=previous;
}
async function clubNetworkOpenTrial(){
 let trial;
 try{
  trial=await clubNetworkRequest('/rest/v1/rpc/cruza_open_trial',{method:'POST',body:{}});
 }catch(error){
  if(error.code==='PGRST202')return false;
  throw error;
 }
 if(typeof trial!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(trial))return false;
 if(clubNetworkConfig.trial)return trial===clubNetworkClubId;
 clubNetworkSwitchTrial(trial);
 return true;
}
function clubNetworkSwitchTrial(trial){
 if(!flushCoachWorkspace())throw Error('Impossible de préserver le travail ouvert.');
 const target=trial||clubNetworkConfig.affiliationClubId;
 const url=new URL(location.href);
 if(trial)url.searchParams.set('essai',trial);else url.searchParams.delete('essai');
 url.searchParams.delete('auth');
 url.hash='';
 sessionStorage.setItem('vestiaire-private-session:'+clubNetworkBase+'/'+target,JSON.stringify({session:clubNetworkSession}));
 sessionStorage.removeItem(clubNetworkSessionKey);
 location.replace(url.href);
}
async function clubNetworkLoadMember(){
 if(clubNetworkConfig.trial&&!await clubNetworkOpenTrial())throw clubNetworkError('Compte non autorisé',403);
 const members=await clubNetworkRequest('/rest/v1/club_members?select=user_id,display_name,active&order=display_name');
 if(!Array.isArray(members))throw Error('Réponse invalide');
 const member=members.find(m=>m.user_id===clubNetworkSession.user.id&&m.active===true);
 if(!member){
  if(!clubNetworkConfig.trial&&clubNetworkClubId&&await clubNetworkOpenTrial())return false;
  throw clubNetworkError('Compte non autorisé',403);
 }
 if(clubNetworkConfig.preserveLegacyDrafts){
  const previousId=await clubNetworkRequest('/rest/v1/rpc/cruza_legacy_storage_id',{method:'POST',body:{}});
  if(typeof previousId==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(previousId))member.storageCoachId='account-'+previousId;
 }
 clubNetworkMembers=members;clubNetworkMember=member;
 if(!clubNetworkBound()||activeCoach.name!==member.display_name){
  if(!flushCoachWorkspace())throw Error('Impossible de préserver le travail ouvert.');
  sessionStorage.setItem(clubNetworkBindingKey,JSON.stringify({userId:member.user_id,coach:{id:member.storageCoachId||clubNetworkCoachId(member.user_id),name:member.display_name}}));
  const url=new URL(location.href);url.searchParams.delete('mode');url.searchParams.delete('auth');url.hash='educateurs';history.replaceState(null,'',url.href);location.reload();return false;
 }
 const author=$('club-network-author'),previous=author.value;author.replaceChildren();const all=el('option','','Tous les éducateurs');all.value='';author.append(all);
 for(const m of members){const option=el('option','',m.display_name+(m.active?'':' · ancien membre'));option.value=m.user_id;author.append(option);}author.value=previous;
 clubNetworkRenderState();return true;
}
async function clubNetworkPublish(source,expected=clubNetworkKnownVersion(source.kind,source.id)){
 if(!clubNetworkBound()||!clubNetworkPayloadValid(source.kind,source.payload))throw Error('Document invalide');
 if(new Blob([JSON.stringify(source.payload)]).size>7*1024*1024)throw clubNetworkError('Document trop volumineux',400);
 const response=await clubNetworkRequest('/rest/v1/rpc/club_publish_document?select=id,owner_id,kind,source_id,revision,updated_at',{method:'POST',body:{p_kind:source.kind,p_source_id:source.id,p_title:source.title,p_payload:source.payload,p_expected_revision:expected.revision,p_expected_id:expected.id}});
 const row=Array.isArray(response)?response[0]:response;if(!row||row.owner_id!==clubNetworkSession.user.id||row.source_id!==source.id||!Number.isInteger(row.revision))throw Error('Réponse invalide');
 clubNetworkRememberVersion(source.kind,source.id,row.revision,row.id);return row;
}
function clubNetworkSamePayload(a,b){
 if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&clubNetworkSamePayload(a[k],b[k]));
}
function clubNetworkCanRememberLoadedVersion(known,isOpen,opened,payload){
 // Recover a lost tab-local revision only when the open draft is exactly the server copy.
 // Never advance the base of a draft that differs or already has a known revision.
 if(!isOpen)return true;
 if(known.revision!==0||!opened||!payload)return false;
 // Draft autosave refreshes this timestamp even when no document content changed.
 const local={...opened},remote={...payload};delete local.updatedAt;delete remote.updatedAt;
 return clubNetworkSamePayload(local,remote);
}
async function clubNetworkFlushPending(){
 const generation=clubNetworkGeneration;
 const execute=async()=>{
  for(const job of clubNetworkPendingJobs()){
   if(generation!==clubNetworkGeneration||!clubNetworkBound())return;if(job.conflict)continue;
   let row=null;
   try{
    if(job.op==='delete'){
     if(!job.expected.revision){const existing=await clubNetworkRequest('/rest/v1/club_documents?'+new URLSearchParams({select:'id,revision',owner_id:'eq.'+clubNetworkSession.user.id,kind:'eq.'+job.kind,source_id:'eq.'+job.id,limit:'1'}));if(existing?.length)throw clubNetworkError('Version inconnue',409,'40001');}
     if(job.expected.revision>0)await clubNetworkRequest('/rest/v1/rpc/club_remove_document',{method:'POST',body:{p_id:job.expected.id,p_expected_revision:job.expected.revision}});
     clubNetworkRememberVersion(job.kind,job.id,0);
    }else{
     const raw=JSON.parse(coachStorageGet(clubNetworkLibraryKey(job.kind))||'[]'),payload=raw.map(x=>job.kind==='composition'?x?.state:x).find(x=>clubNetworkPayloadId(job.kind,x)===job.id),source=payload&&clubNetworkSource(job.kind,payload);
     if(!source)throw clubNetworkError('Document local introuvable ou invalide',400,'document_invalid');row=await clubNetworkPublish(source,job.expected);
    }
    const latest=clubNetworkPending(job.kind,job.id);
    if(latest?.stamp===job.stamp)localStorage.removeItem(clubNetworkPendingKey(job.kind,job.id));
    else if(latest&&row){latest.expected={revision:row.revision,id:row.id};localStorage.setItem(clubNetworkPendingKey(job.kind,job.id),JSON.stringify(latest));}
   }catch(error){
    if(['40001','PT409'].includes(error.code)){
     // Stop repeating a refused write even if fetching the remote version times out.
     const conflicted=clubNetworkPending(job.kind,job.id);
     if(conflicted?.stamp===job.stamp){conflicted.conflict=true;localStorage.setItem(clubNetworkPendingKey(job.kind,job.id),JSON.stringify(conflicted));}
     const found=await clubNetworkRequest('/rest/v1/club_documents?'+new URLSearchParams({select:'*',owner_id:'eq.'+clubNetworkSession.user.id,kind:'eq.'+job.kind,source_id:'eq.'+job.id,limit:'1'})),remote=found?.[0];
     const payload=clubNetworkLibrary(job.kind).find(p=>clubNetworkPayloadId(job.kind,p)===job.id);
     if(job.op==='delete'&&!remote||job.op==='save'&&remote&&remote.owner_id===clubNetworkSession.user.id&&remote.kind===job.kind&&remote.source_id===job.id&&clubNetworkPayloadValid(job.kind,remote.payload)&&clubNetworkSamePayload(remote.payload,payload)){
      clubNetworkRememberVersion(job.kind,job.id,remote?.revision||0,remote?.id||null);const latest=clubNetworkPending(job.kind,job.id);
      if(latest?.stamp===job.stamp)localStorage.removeItem(clubNetworkPendingKey(job.kind,job.id));
      else if(latest&&remote){latest.expected={id:remote.id,revision:remote.revision};localStorage.setItem(clubNetworkPendingKey(job.kind,job.id),JSON.stringify(latest));}
      continue;
     }
     const latest=clubNetworkPending(job.kind,job.id);if(latest?.stamp===job.stamp){latest.conflict=true;localStorage.setItem(clubNetworkPendingKey(job.kind,job.id),JSON.stringify(latest));}continue;}
    throw error;
   }
  }
 };
 if(navigator.locks)await navigator.locks.request('vestiaire-sync:'+clubNetworkBase+':'+activeCoach.id,execute);else await execute();
}
let clubNetworkSyncAfterWrite=false;
function clubNetworkQueueSync({force=false,afterWrite=false}={}){
 // Focus and timer events coalesce, but a write can arrive after the outbox was read.
 if(clubNetworkQueue){
  if(afterWrite)clubNetworkSyncAfterWrite=true;
  return clubNetworkQueue;
 }
 if(!force&&Date.now()<clubNetworkRetryAfter)return Promise.resolve();
 clubNetworkQueue=Promise.resolve().then(async()=>{
  do{
   clubNetworkSyncAfterWrite=false;
   await clubNetworkSync();
  }while(clubNetworkSyncAfterWrite&&Date.now()>=clubNetworkRetryAfter);
 }).finally(()=>{clubNetworkQueue=null;});
 return clubNetworkQueue;
}
async function clubNetworkSync(){
 if(!clubNetworkBound())return;if(clubNetworkSyncPromise)return clubNetworkSyncPromise;
 clubNetworkSyncPromise=(async()=>{
  try{
   if(!await clubNetworkLoadMember())return;
   clubNetworkRepairSaves();
   await clubNetworkUpdatePresence();
   await clubNetworkFlushPending();
   const all=[];for(let offset=0;;offset+=100){
    if(offset>=10000)throw Error('Trop de documents');
    const page=await clubNetworkRequest('/rest/v1/club_documents?'+new URLSearchParams({select:'id,owner_id,kind,source_id,title,revision,updated_at',order:'updated_at.desc,id.asc',limit:'100',offset:String(offset)}));
    if(!Array.isArray(page))throw Error('Réponse invalide');all.push(...page);if(page.length<100)break;
   }
   clubNetworkRows=all;
   clubNetworkRetireLocalCopies(all);
   for(const metadata of all.filter(r=>r.owner_id===clubNetworkSession.user.id)){
    if(clubNetworkPending(metadata.kind,metadata.source_id))continue;
    const known=clubNetworkKnownVersion(metadata.kind,metadata.source_id),exists=clubNetworkLibrary(metadata.kind).some(p=>clubNetworkPayloadId(metadata.kind,p)===metadata.source_id);
    const cached=clubNetworkCachedVersions.get(metadata.kind+':'+metadata.source_id);
    if(cached?.teamId&&cached.teamId!==activeCoachTeam.id&&cached.id===metadata.id&&cached.revision===metadata.revision)continue;
    if(exists&&((known.id===metadata.id&&known.revision===metadata.revision)||(cached?.id===metadata.id&&cached?.revision===metadata.revision)))continue;
    const rows=await clubNetworkRequest('/rest/v1/club_documents?select=*&id=eq.'+encodeURIComponent(metadata.id)+'&limit=1'),row=rows?.[0];if(!row||!clubNetworkPayloadValid(row.kind,row.payload)||clubNetworkPayloadId(row.kind,row.payload)!==row.source_id)continue;
    const team=coachTeamDescriptor(row.payload);coachTeamDiscover(team,true);
    if(!coachTeamOwns(row.payload)){clubNetworkCachedVersions.set(row.kind+':'+row.source_id,{id:row.id,revision:row.revision,teamId:team.id});continue;}
    const list=clubNetworkLibrary(row.kind),opened=row.kind==='training'?currentTraining:row.kind==='report'?currentReport:state;
    // Une mise à jour distante ne touche jamais le brouillon ouvert, ni sa version de départ.
    const isOpen=row.kind==='composition'&&typeof terrainHasDraftId==='function'?(row.payload.pionExplanation?simpleState.sequenceId===row.source_id:terrainHasDraftId(row.source_id)):clubNetworkPayloadId(row.kind,opened)===row.source_id;
    clubNetworkSetLibrary(row.kind,[structuredClone(row.payload),...list.filter(p=>clubNetworkPayloadId(row.kind,p)!==row.source_id)]);
    clubNetworkCachedVersions.set(row.kind+':'+row.source_id,{id:row.id,revision:row.revision});
    const openSnapshot=row.kind==='composition'?(row.payload.pionExplanation?null:typeof getTerrainDraftFor==='function'?getTerrainDraftFor(row.payload):opened):opened;
    if(clubNetworkCanRememberLoadedVersion(known,isOpen,openSnapshot,row.payload))clubNetworkRememberVersion(row.kind,row.source_id,row.revision,row.id);
   }
   const ownIds=new Set(all.filter(r=>r.owner_id===clubNetworkSession.user.id).map(r=>r.kind+':'+r.source_id));
   for(const kind of Object.keys(clubNetworkKinds)){
    const list=clubNetworkLibrary(kind),next=list.filter(p=>{const id=clubNetworkPayloadId(kind,p),known=clubNetworkKnownVersion(kind,id);if(known.revision>0&&!ownIds.has(kind+':'+id)&&!clubNetworkPending(kind,id)){clubNetworkRememberVersion(kind,id,0);return false;}return true;});
    if(next.length!==list.length)clubNetworkSetLibrary(kind,next);
   }
   if(typeof clubReferenceRefresh==='function')await clubReferenceRefresh();
   clubNetworkRenderSources();clubNetworkRenderRows();
   clubNetworkFailures=0;clubNetworkRetryAfter=0;
   const pending=clubNetworkPendingJobs(),conflicts=pending.filter(j=>j.conflict).length;
   clubSaveStatus(conflicts?'error':pending.length?'pending':'saved',conflicts?'Conflit de version : votre copie locale est conservée. Ouvrez le document partagé avant de reporter vos changements.':pending.length?pending.length+' document(s) conservé(s) sur cet appareil, en attente de partage.':'Confirmation du serveur à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'})+'. Les documents sont synchronisés selon leur visibilité.',conflicts>0);
   clubNetworkStatus(conflicts?conflicts+' conflit(s) à résoudre dans « Travail du club ». Vos versions locales sont conservées.':pending.length?pending.length+' enregistrement(s) en attente de synchronisation.':'Synchronisé avec le club · '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'}));
  }catch(error){clubNetworkFailures++;clubNetworkRetryAfter=Date.now()+Math.min(300000,30000*2**Math.min(clubNetworkFailures-1,4));clubSaveStatus(!navigator.onLine||error instanceof TypeError||error.name==='TimeoutError'?'pending':'error',!navigator.onLine||error instanceof TypeError||error.name==='TimeoutError'?'Connexion indisponible : les enregistrements locaux restent en attente. Nouvelle tentative au retour de la connexion.':clubNetworkMessage(error));clubNetworkPresenceState='unavailable';clubNetworkConnected=[];clubNetworkActivity=[];clubNetworkActivityState='unavailable';clubNetworkRenderPresence();if(error.status===401||error.status===403||error.code==='42501')clubNetworkClear();clubNetworkStatus(clubNetworkMessage(error));}
  finally{clubNetworkSyncPromise=null;}
 })();return clubNetworkSyncPromise;
}
function clubNetworkRenderRows(){
 const profiles=$('club-network-coach-cards');profiles.replaceChildren();
 const everyone=el('button','club-coach-card','Choisir un éducateur');everyone.setAttribute('aria-pressed',String(!$('club-network-author').value));everyone.onclick=()=>{$('club-network-author').value='';$('club-network-author').dispatchEvent(new Event('change'));};profiles.append(everyone);
 const countsByCoach=new Map();for(const row of clubNetworkRows)countsByCoach.set(row.owner_id,(countsByCoach.get(row.owner_id)||0)+1);
 for(const member of clubNetworkMembers){const count=countsByCoach.get(member.user_id)||0;if(!member.active&&!count)continue;const button=el('button','club-coach-card');button.dataset.userId=member.user_id;button.append(el('strong','',member.display_name),el('span','',(member.user_id===clubNetworkSession.user.id?'Mon profil · ':'')+count+' document(s)'),el('span','club-coach-activity'));button.setAttribute('aria-pressed',String($('club-network-author').value===member.user_id));button.onclick=()=>{$('club-network-author').value=member.user_id;$('club-network-author').dispatchEvent(new Event('change'));};profiles.append(button);}
 clubNetworkRenderCoachActivity();
 const root=$('club-network-list'),author=$('club-network-author').value,kind=$('club-network-kind').value;root.replaceChildren();
 let rows=clubNetworkRows.filter(r=>(!author||r.owner_id===author)&&clubNetworkKindMatches(r,kind)&&(typeof clubDocumentTitleMatches!=='function'||clubDocumentTitleMatches(r))&&(typeof clubDocumentMatches!=='function'||clubDocumentMatches(r)));if(typeof clubFoldersVisibleRows==='function')rows=clubFoldersVisibleRows(rows);
 if(!rows.length)root.append(el('p','report-panel','Aucun document affiché pour ces critères. Modifiez les filtres ou poursuivez la recherche si elle est partielle.'));
 for(const row of rows.slice(0,clubNetworkPageSize)){
  const own=row.owner_id===clubNetworkSession.user.id,card=el('article','report-panel club-network-card'),info=el('div');info.append(el('h3','',row.title),el('p','',(row.title.startsWith('Effectif · ')?'Effectif':row.title.startsWith('Explication · ')?'Explication · pions':clubNetworkKinds[row.kind])+' · '+clubNetworkAuthor(row.owner_id)),el('p','hint','Version '+row.revision+' · '+new Date(row.updated_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})));
  const actions=el('div','report-actions'),open=el('button',own?'primary':'export',own?'Ouvrir pour modifier':'Consulter');open.onclick=()=>clubNetworkRun(()=>clubNetworkOpen(row));actions.append(open);
  if(own){const remove=el('button','export','Supprimer du club');remove.onclick=()=>clubNetworkRun(async()=>{
   if(!confirm('Supprimer ce document enregistré du club et de votre bibliothèque ? Le brouillon ouvert reste conservé.'))return;
   await clubNetworkRequest('/rest/v1/rpc/club_remove_document',{method:'POST',body:{p_id:row.id,p_expected_revision:row.revision}});localStorage.removeItem(clubNetworkPendingKey(row.kind,row.source_id));clubNetworkRememberVersion(row.kind,row.source_id,0);clubNetworkSetLibrary(row.kind,clubNetworkLibrary(row.kind).filter(p=>clubNetworkPayloadId(row.kind,p)!==row.source_id));await clubNetworkSync();
  });actions.append(remove);}
  card.append(info,actions);if(typeof clubDocumentDecorate==='function')clubDocumentDecorate(card,row);root.append(card);
 }
 $('club-network-more').hidden=rows.length<=clubNetworkPageSize;if(typeof clubDocumentSearchProgress==='function')clubDocumentSearchProgress();
}
function clubNetworkShowView(on=true){
 if(!on){document.body.classList.remove('club-network-mode');$('club-network-dialog').hidden=true;$('view-club-network').classList.remove('active');$('view-club-network').setAttribute('aria-pressed','false');return;}
 if(!clubNetworkBound())return clubNetworkRequestPrivate();
 if(on){setTrainingView(false);setReportView(false);setCoachAgenda(false);stopAnimation();document.body.classList.add('club-network-mode');$('club-network-dialog').hidden=false;for(const id of ['view-pitch','view-training','view-reports','view-coach-agenda']){$(id).classList.remove('active');$(id).setAttribute('aria-pressed','false');}clubNetworkRenderRows();clubNetworkQueueSync();}
 else{document.body.classList.remove('club-network-mode');$('club-network-dialog').hidden=true;}
 $('view-club-network').classList.toggle('active',on);$('view-club-network').setAttribute('aria-pressed',String(on));
}
function clubNetworkRequestPrivate(){
 if(!clubNetworkPrivateRequested&&!flushCoachWorkspace())return;
 clubNetworkPrivateRequested=true;history.replaceState(null,'','#educateurs');clubNetworkRenderState();clubNetworkStatus(clubNetworkReady?'Connectez-vous ou créez votre espace d’essai personnel.':'Service du club non configuré.');
}
async function clubNetworkOpen(metadata,previewOnly=false){
 const rows=await clubNetworkRequest('/rest/v1/club_documents?select=*&id=eq.'+encodeURIComponent(metadata.id)+'&limit=1'),row=rows?.[0];if(!row||!clubNetworkPayloadValid(row.kind,row.payload)||clubNetworkPayloadId(row.kind,row.payload)!==row.source_id)throw clubNetworkError('Document incompatible',400);
 clubNetworkPreview=row;
 if(row.owner_id===clubNetworkSession.user.id&&!coachTeamOwns(row.payload)&&!previewOnly){coachTeamDiscover(coachTeamDescriptor(row.payload),true);notify('Ce document appartient à « '+coachTeamDescriptor(row.payload).label+' ». Sélectionnez cette équipe en haut pour le modifier.');return;}
 if(row.payload.squadDirectory&&row.owner_id===clubNetworkSession.user.id&&!previewOnly){const pending=clubNetworkPending(row.kind,row.source_id);if(pending){squadResolveRemote(row);return;}clubNetworkSetLibrary(row.kind,[structuredClone(row.payload),...clubNetworkLibrary(row.kind).filter(p=>p.documentId!==row.source_id)]);clubNetworkRememberVersion(row.kind,row.source_id,row.revision,row.id);openCoachSquad();return;}
 if(row.owner_id===clubNetworkSession.user.id&&!previewOnly){clubNetworkImport(true);return;}
 let content;if(row.kind==='training'){const original=currentTraining;try{currentTraining=structuredClone(row.payload);content=trainingDocument();}finally{currentTraining=original;}}
 else if(row.kind==='report'){const original=currentReport;try{currentReport=structuredClone(row.payload);content=buildReportDocument();}finally{currentReport=original;}}
 else content=clubNetworkComposition(row.payload);
 $('club-network-copy').textContent=row.payload.squadDirectory?'Ajouter à mon effectif':'Copier dans mon espace';
 $('club-network-preview-title').textContent=row.title;$('club-network-preview-author').textContent=clubNetworkAuthor(row.owner_id)+' · version '+row.revision+' · lecture seule';$('club-network-preview-content').replaceChildren(content);$('club-network-preview').showModal();
}
function clubNetworkImport(openOwn=false,forceCopy=false){
 const row=clubNetworkPreview;if(!row||!clubNetworkBound())return;if(row.payload.squadDirectory){
  if(!squadImportShared(row.payload.squadDirectory))return;
  $('club-network-preview-close').click();
  openCoachSquad();
  return;
 }
 if(row.owner_id===clubNetworkSession.user.id&&!forceCopy&&!coachTeamOwns(row.payload))return notify('Sélectionnez l’équipe de ce document avant de l’ouvrir.');
 if(row.payload.pionExplanation)return simpleExplanationImport(row,forceCopy);
 const kind=row.kind,own=row.owner_id===clubNetworkSession.user.id&&!forceCopy,payload=structuredClone(row.payload),opened=kind==='training'?currentTraining:kind==='report'?currentReport:(typeof getTerrainDraftFor==='function'?getTerrainDraftFor(row.payload):state);
 if(own&&!coachTeamOwns(payload))return notify('Sélectionnez l’équipe de ce document avant de l’ouvrir.');
 if(own){
  if(!confirm('Ouvrir cette version enregistrée ? Votre travail différent restera récupérable, sans créer de doublon dans la bibliothèque.'))return;
  if(document.body.classList.contains('training-mode')&&!applyTrainingForm())return;
  const list=clubNetworkLibrary(kind),pending=clubNetworkPending(kind,row.source_id);
  // Conserver les différences du document ouvert et toute sauvegarde locale non envoyée.
  const backups=[];if(clubNetworkPayloadValid(kind,opened)&&JSON.stringify(opened)!==JSON.stringify(payload))backups.push(opened);
  const unsent=list.find(p=>clubNetworkPayloadId(kind,p)===row.source_id);if(pending&&unsent&&JSON.stringify(unsent)!==JSON.stringify(opened))backups.push(unsent);
  clubNetworkKeepRecoveryPayloads(kind,backups);
  clubNetworkSetLibrary(kind,[payload,...list.filter(p=>clubNetworkPayloadId(kind,p)!==row.source_id)]);localStorage.removeItem(clubNetworkPendingKey(kind,row.source_id));clubNetworkRememberVersion(kind,row.source_id,row.revision,row.id);
  if(kind==='training'){currentTraining=payload;saveTrainingDraft();syncTrainingForm();renderTrainingBlocks();renderTrainingCatalogue();$('view-training').click();}
  else if(kind==='report'){currentReport=payload;flushReportDraft();renderReportContent();$('view-reports').click();}
  else{state=payload;render();persist();$('view-pitch').click();}
 }else{
  if(!confirm('Créer une copie indépendante dans votre espace ? L’original du collègue sera conservé.'))return;
  delete payload.clubReference;delete payload.clubApproval;delete payload.clubValidation;payload.teamContext={...activeCoachTeam};
  if(kind==='training')delete payload.attendance;
  if(kind==='composition')payload.documentId=crypto.randomUUID();else payload.id=crypto.randomUUID();payload.title=('Copie · '+(payload.title||row.title)).slice(0,100);if(kind==='training')payload.coach=activeCoach.name;if(kind==='report')payload.info.coach=activeCoach.name;
  clubNetworkSetLibrary(kind,[payload,...clubNetworkLibrary(kind)]);clubNetworkMarkPending(kind,clubNetworkPayloadId(kind,payload),'save');clubNetworkQueueSync();notify('Copie ajoutée dans votre bibliothèque ; partage en attente de confirmation.');
 }
 $('club-network-preview').close();clubNetworkRenderSources();
}
async function clubNetworkRun(action){
 if(clubNetworkBusy)return;clubNetworkBusy=true;if(typeof clubAccountBusy==='function')clubAccountBusy(true);try{await action();}catch(error){if(error.status===401||error.status===403||error.code==='42501')clubNetworkClear();clubNetworkStatus(!clubNetworkBound()&&typeof clubAccountMessage==='function'?clubAccountMessage(error):clubNetworkMessage(error));}finally{clubNetworkBusy=false;if(typeof clubAccountBusy==='function')clubAccountBusy(false);if(typeof clubAccountContinueReturn==='function')clubAccountContinueReturn();}
}
async function clubNetworkAfterLogin(session){
 clubNetworkStoreSession(session);if(!await clubNetworkLoadMember())return;
 // Membership is verified above. Document transfer must not delay opening the workspace.
 if(!clubNetworkBound())return;
 if(new URLSearchParams(location.search).get('return')==='commercial'){
  location.replace('commercial/');
  return;
 }
 clearInterval(clubNetworkTimer);clubNetworkTimer=setInterval(()=>{if(!document.hidden)clubNetworkQueueSync();},30000);
 const url=new URL(location.href);url.searchParams.delete('auth');history.replaceState(history.state,'',url.href);if(typeof showClubHome==='function')showClubHome();else clubNetworkShowView();document.dispatchEvent(new CustomEvent('club-session-ready'));
 clubNetworkQueueSync().catch(error=>clubNetworkStatus(clubNetworkMessage(error)));
}
async function clubNetworkLogout(){
 if(!flushCoachWorkspace())return;
 const leaving=clubNetworkLeavePresence(),logout=fetch(clubNetworkBase+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:clubNetworkConfig.publishableKey,Authorization:'Bearer '+clubNetworkSession.access_token},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3000)});clubNetworkClear();clubNetworkStatus('Déconnexion en cours…');await Promise.allSettled([leaving,logout]);location.replace('accueil.html');
}
$('club-network-login').onsubmit=e=>{e.preventDefault();clubNetworkRun(async()=>{
 const email=$('club-network-email').value.trim(),password=$('club-network-password').value;$('club-network-password').value='';clubNetworkStatus('Connexion et récupération de votre espace…');
 const session=await clubNetworkRequest('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email,password}});await clubNetworkAfterLogin(session);
});};
function clubAuthChoose(mode){
 const signup=mode==='signup';$('club-network-login').hidden=signup;$('club-network-signup').hidden=!signup;$('club-auth-show-signup').hidden=signup;
 const url=new URL(location.href);url.searchParams.set('auth',signup?'signup':'login');history.replaceState(null,'',url.href);
 if(signup)clubNetworkStatus('Confirmez votre adresse e-mail pour ouvrir votre espace d’essai personnel.');
}
$('club-signup-terms-link').href=CRUZA_TERMS.url;
$('club-auth-show-signup').onclick=()=>clubAuthChoose('signup');
$('club-auth-show-login').onclick=()=>clubAuthChoose('login');
$('club-network-signup').onsubmit=e=>{e.preventDefault();clubNetworkRun(async()=>{
 const firstName=$('club-signup-first-name').value.trim(),lastName=$('club-signup-last-name').value.trim();if(!firstName||!lastName||(firstName+' '+lastName).length>70)return clubNetworkStatus('Renseignez un prénom et un nom, avec 70 caractères maximum au total.');
 if(!$('club-signup-terms').checked)return clubNetworkStatus('Cochez la case des CGU pour créer votre compte.');
 const email=$('club-signup-email').value.trim(),password=$('club-signup-password').value;if(password!==$('club-signup-confirm').value)return clubNetworkStatus('Les deux mots de passe doivent être identiques.');
 const source=new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
 const signupSource=['instagram','tiktok','facebook','youtube','site-vitrine'].includes(source)?source:undefined;
 const redirect=new URL('index.html',location.href);
 await clubNetworkRequest('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect.href),{
  method:'POST',auth:false,body:{email,password,data:{first_name:firstName,last_name:lastName,terms_accepted:true,terms_version:CRUZA_TERMS.version,cruza_signup_source:signupSource}},
 });
 $('club-signup-password').value='';$('club-signup-confirm').value='';
 clubAuthChoose('login');$('club-network-email').value=email;
 clubNetworkStatus('Consultez votre messagerie et vos indésirables pour confirmer votre adresse. Si vous avez déjà un compte confirmé, connectez-vous.');
});};
$('club-network-password-form').onsubmit=e=>{e.preventDefault();clubNetworkRun(async()=>{
 const password=$('club-network-old-password').value,next=$('club-network-new-password').value;if(next.length<12||next!==$('club-network-confirm-password').value)return clubNetworkStatus('Choisissez deux mots de passe identiques de 12 caractères minimum.');
 const session=await clubNetworkRequest('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email:clubNetworkSession.user.email,password}});if(session.user?.id!==clubNetworkSession.user.id)throw clubNetworkError('Compte différent',403);clubNetworkStoreSession(session);await clubNetworkRequest('/auth/v1/user',{method:'PUT',body:{password:next}});for(const id of ['club-network-old-password','club-network-new-password','club-network-confirm-password'])$(id).value='';clubNetworkStatus('Mot de passe modifié.');
});};
for(const id of ['club-network-logout','club-account-signout'])$(id).onclick=()=>clubNetworkRun(clubNetworkLogout);
for(const id of ['view-club-network','club-account-library'])$(id).onclick=()=>clubNetworkShowView();
$('club-network-shortcut').onclick=e=>{e.preventDefault();clubNetworkShowView();};$('club-network-close').onclick=()=>$('view-pitch').click();
for(const id of ['view-pitch','view-training','view-reports','view-coach-agenda'])$(id).addEventListener('click',()=>clubNetworkShowView(false));
$('club-network-preview-close').onclick=()=>{$('club-network-preview').close();$('club-network-preview-content').replaceChildren();clubNetworkPreview=null;};$('club-network-copy').onclick=()=>clubNetworkRun(()=>clubNetworkImport(false,true));
for(const id of ['club-network-author','club-network-kind'])$(id).onchange=()=>{clubNetworkPageSize=50;clubNetworkRenderRows();};$('club-network-more').onclick=()=>{clubNetworkPageSize+=50;clubNetworkRenderRows();};$('club-network-refresh').onclick=()=>clubNetworkQueueSync();
$('club-network-publish').onclick=()=>clubNetworkRun(async()=>{const value=$('club-network-source').value;if(value==='')return clubNetworkStatus('Choisissez un document enregistré.');const s=clubNetworkSources[Number(value)];clubNetworkMarkPending(s.kind,s.id,'save');await clubNetworkQueueSync();});
$('club-network-import-local').onclick=()=>clubNetworkRun(async()=>{
 if(!confirm('Importer les documents du profil local sélectionné dans votre compte et les partager au club ? Ne continuez que pour vos propres documents. Les originaux locaux seront conservés.'))return;
 let count=0;for(const kind of Object.keys(clubNetworkKinds)){
  const list=[...clubNetworkLibrary(kind)];for(const profile of coachProfiles.filter(p=>p.id===$('club-network-legacy-profile').value)){let raw;try{raw=JSON.parse(localStorage.getItem(coachStorageKey(clubNetworkLibraryKey(kind),profile.id))||'[]');}catch{continue;}if(!Array.isArray(raw))continue;
   for(const entry of raw){const payload=structuredClone(kind==='composition'?entry.state:entry);if(!clubNetworkPayloadValid(kind,payload))continue;delete payload.teamContext;if(kind==='composition'){payload.documentId=crypto.randomUUID();if(payload.pionExplanation){payload.pionExplanation.id=payload.documentId;payload.pionExplanation.state.sequenceId=payload.documentId;}}else payload.id=crypto.randomUUID();list.push(payload);clubNetworkMarkPending(kind,clubNetworkPayloadId(kind,payload),'save');count++;}
  }clubNetworkSetLibrary(kind,list);
 }clubNetworkStatus(count+' document(s) importé(s).');await clubNetworkQueueSync();
});
// Enregistrer dans le site privé signifie enregistrer sur le compte et rendre visible au club.
coachStorageSet=function(key,value){
 const kind=key==='vestiaire-training-library'?'training':key==='vestiaire-reports'?'report':key==='vestiaire-saves'?'composition':null;
 let staged=false;
 try{
  if(kind)value=coachTeamEncodeLibrary(key,value);
  if(kind&&clubNetworkBound()){
   clubNetworkRepairSaves(key);
   let existing=localStorage.getItem(clubNetworkSaveJournalKey(key));
   if(existing&&coachStorageGet(key)===clubNetworkParseJournal(existing).value){clubNetworkRepairSaves();existing=null;}
   const previous=coachStorageGet(key);if(coachLibraryBaselines.has(key)&&coachLibraryBaselines.get(key)!==previous&&previous!==value){clubSaveLocalConflicts.add(key);throw clubNetworkError('Bibliothèque changée dans un autre onglet',0,'local_library_conflict');}if(existing)clubNetworkArchiveInterruptedSave(key,existing);const jobs=clubNetworkSaveIntents(kind,previous,value);
   localStorage.setItem(clubNetworkSaveJournalKey(key),clubNetworkEncodeJournal(key,value,jobs));staged=true;
  }
  clubNetworkOriginalStorageSet(key,value);clubSaveLocalErrors.delete(key);clubSaveLocalConflicts.delete(key);
 }catch(error){if(staged){try{localStorage.removeItem(clubNetworkSaveJournalKey(key));}catch{}}clubSaveLocalErrors.add(key);clubSaveStatus('error',clubNetworkLocalSaveMessage(error,key));throw error;}
 if(!kind||!clubNetworkBound())return;
 try{clubNetworkRepairSaves();clubNetworkStatus('Enregistré sur cet appareil · synchronisation avec le club…');clubNetworkQueueSync({afterWrite:true});}
 catch{clubSaveLocalErrors.add('queue:'+key);clubSaveStatus('error','Enregistré sur cet appareil, mais la préparation du partage a échoué. Le journal est conservé ; utilisez Réessayer après avoir libéré de l’espace.');clubNetworkStatus('Enregistré sur cet appareil ; partage non confirmé.');}
};

function clubNetworkResume(){if(typeof clubAccountRecoveryActive!=='undefined'&&clubAccountRecoveryActive)return;if(clubNetworkSession){try{const saved=JSON.parse(sessionStorage.getItem(clubNetworkSessionKey)||'null')?.session;if(saved?.user?.id!==clubNetworkSession.user.id){clubNetworkClear();clubNetworkStatus('Votre session est terminée. Connectez-vous à nouveau.');return;}clubNetworkStoreSession(saved);}catch{clubNetworkClear();clubNetworkStatus('Votre session n’est plus disponible. Connectez-vous à nouveau.');return;}}if(clubNetworkSession&&!clubNetworkMember&&!clubNetworkBusy)clubNetworkRun(()=>clubNetworkAfterLogin(clubNetworkSession));else clubNetworkQueueSync();}
window.addEventListener('offline',()=>{if(clubNetworkBound())clubSaveStatus('pending','Hors connexion : le partage et la vérification sont en attente. Les documents déjà partagés restent disponibles au club.');});
for(const event of ['online','focus'])window.addEventListener(event,clubNetworkResume);document.addEventListener('visibilitychange',()=>{if(!document.hidden)clubNetworkQueueSync();});
window.addEventListener('hashchange',()=>{if(location.hash==='#educateurs'&&!clubNetworkBound())clubNetworkRequestPrivate();});
for(const profile of coachProfiles){const option=el('option','',profile.name);option.value=profile.id;$('club-network-legacy-profile').append(option);}
clubNetworkRenderState();
if(new URLSearchParams(location.search).get('auth')==='signup')clubAuthChoose('signup');
// Vérification de la session enregistrée : l'écran de connexion reste masqué tant qu'elle dure (classe posée dans l'en-tête de index.html).
const clubSessionChecked=()=>document.documentElement.classList.remove('club-session-checking');
if(clubNetworkReady&&!clubNetworkLocalMode){
 try{const handled=typeof clubAccountHandleReturn==='function'&&clubAccountHandleReturn();const saved=JSON.parse(sessionStorage.getItem(clubNetworkSessionKey)||'null');if(handled){clubSessionChecked();}else if(saved?.session?.user?.id)clubNetworkRun(()=>clubNetworkAfterLogin(saved.session)).finally(clubSessionChecked);else{clubSessionChecked();if(!new URLSearchParams(location.search).has('auth')&&/^https?:$/.test(location.protocol))location.replace('accueil.html');else if(!$('club-network-signup').hidden)clubNetworkStatus('Confirmez votre adresse e-mail pour ouvrir votre espace d’essai personnel.');else clubNetworkStatus('Connectez-vous pour entrer dans l’espace privé du club.');}}catch{clubNetworkClear();clubSessionChecked();}
}else clubSessionChecked();

function clubNetworkCoachActivity(person){
 const details=clubNetworkActivityState==='ready'?clubNetworkActivity.find(p=>p.user_id===person.user_id):null,known=typeof details?.is_online==='boolean'||clubNetworkPresenceState==='ready';
 const online=person.active&&(typeof details?.is_online==='boolean'?details.is_online:clubNetworkPresenceState==='ready'&&clubNetworkConnected.some(p=>p.user_id===person.user_id));
 const date=details?.last_login?new Date(details.last_login):null;
 const lastLogin=date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(date):details&&details.last_login===null?'Pas encore de connexion':'Non disponible';
 return {online,label:!person.active?'Accès désactivé':online?'En ligne':known?'Hors ligne':'Statut indisponible',lastLogin};
}
function clubNetworkRenderCoachActivity(){
 const profiles=$('club-network-coach-cards');let help=$('club-presence-help');if(!help){help=el('p','club-presence-help');help.id='club-presence-help';help.setAttribute('role','status');profiles.prepend(help);}
 const setup=[clubNetworkPresenceState,clubNetworkActivityState,clubNetworkPresenceWriteState].includes('setup'),unavailable=[clubNetworkPresenceState,clubNetworkActivityState,clubNetworkPresenceWriteState].includes('unavailable'),reason=setup?'setup':unavailable?'unavailable':'';
 help.hidden=!reason;if(help.dataset.reason!==reason){help.dataset.reason=reason;help.replaceChildren();if(reason){help.append(document.createTextNode(setup?'Le suivi des connexions doit être activé par le responsable du club. ':'Le suivi des connexions est temporairement indisponible. '));if(setup){const link=el('a','','Script d’activation Supabase');link.href='supabase/club-presence.sql';link.target='_blank';link.rel='noopener';help.append(link,document.createTextNode(' · '));}const retry=el('button','export','Réessayer');retry.type='button';retry.onclick=()=>clubNetworkQueueSync();help.append(retry);}}
 for(const card of document.querySelectorAll('#club-network-coach-cards .club-coach-card[data-user-id]')){
  const member=clubNetworkMembers.find(m=>m.user_id===card.dataset.userId),root=card.querySelector('.club-coach-activity');if(!member||!root)continue;
  const activity=clubNetworkCoachActivity(member),status=el('span','club-coach-presence'),dot=el('i',activity.online?'online':'offline');dot.setAttribute('aria-hidden','true');status.append(dot,el('span','club-coach-status',activity.label));
  root.replaceChildren(status,el('small','club-last-login','Dernière connexion : '+activity.lastLogin));
 }
}
function clubNetworkRenderPresence(){
 const root=$('club-connected-names');root.replaceChildren();const ready=clubNetworkPresenceState==='ready';
 $('club-connected-title').textContent='Les éducateurs';$('club-connected-count').textContent=ready?clubNetworkConnected.length+' en ligne':'';
 $('club-connected-status').textContent=ready?'LED verte : activité détectée dans les 90 dernières secondes. Cliquez sur un nom pour consulter son travail.':'Statut en ligne indisponible pour le moment.';
 const online=new Set(clubNetworkConnected.map(p=>p.user_id));
 const people=clubNetworkMembers.filter(m=>m.active).sort((a,b)=>Number(online.has(b.user_id))-Number(online.has(a.user_id))||a.display_name.localeCompare(b.display_name,'fr'));
 if(!people.length)root.append(el('p','hint','Aucun éducateur à afficher.'));
 for(const person of people){
  const status=clubNetworkCoachActivity(person),isOnline=status.online;
  const button=el('button','club-connected-person');button.dataset.userId=person.user_id;
  const dot=el('i',isOnline?'online':'unknown');dot.setAttribute('role','img');dot.setAttribute('aria-label',status.label);
  const name=el('span','',person.display_name+(person.user_id===clubNetworkSession?.user.id?' · vous':''));name.append(el('small','',status.label));
  name.append(el('small','club-last-login','Dernière connexion : '+status.lastLogin));button.append(dot,name);button.onclick=()=>{$('club-network-author').value=person.user_id;$('club-network-author').dispatchEvent(new Event('change'));clubNetworkShowView();};root.append(button);
 }
 clubNetworkRenderCoachActivity();if(typeof renderClubHomeStats==='function')renderClubHomeStats();
}
async function clubNetworkUpdatePresence(){
 if(!clubNetworkBound())return;
 const authError=error=>error?.status===401||error?.status===403||error?.code==='42501';
 const failure=error=>['PGRST202','42P01','42883'].includes(error?.code)||error?.status===404?'setup':'unavailable';
 // L'échec d'un point d'entrée ne doit pas masquer les lectures encore disponibles.
 try{
  if(!document.hidden)await clubNetworkRequest('/rest/v1/rpc/club_presence_ping',{method:'POST',body:{p_session_id:clubNetworkPresenceSession,p_online:true}});clubNetworkPresenceWriteState='ready';
 }catch(error){
  if(authError(error))throw error;clubNetworkPresenceWriteState=failure(error);
 }
 const [presence,activity]=await Promise.allSettled([clubNetworkRequest('/rest/v1/rpc/club_connected_coaches',{method:'POST',body:{}}),clubNetworkRequest('/rest/v1/rpc/club_educator_activity',{method:'POST',body:{}})]);
 for(const result of [presence,activity])if(result.status==='rejected'&&authError(result.reason))throw result.reason;
 if(presence.status==='fulfilled'&&Array.isArray(presence.value)){clubNetworkConnected=presence.value;clubNetworkPresenceState='ready';}
 else{clubNetworkConnected=[];clubNetworkPresenceState=failure(presence.reason);}
 if(activity.status==='fulfilled'&&Array.isArray(activity.value)){clubNetworkActivity=activity.value;clubNetworkActivityState='ready';if(clubNetworkPresenceState!=='ready'){clubNetworkConnected=activity.value.filter(p=>p.is_online===true);clubNetworkPresenceState='ready';}}
 else{clubNetworkActivity=[];clubNetworkActivityState=failure(activity.reason);}
 clubNetworkRenderPresence();
}
async function clubNetworkLeavePresence(keepalive=false){
 if(!clubNetworkBound()||!clubNetworkSession)return;
 // Meilleur effort : une fermeture brutale expire aussi côté serveur après 90 secondes.
 try{await fetch(clubNetworkBase+'/rest/v1/rpc/club_presence_ping',{method:'POST',headers:{apikey:clubNetworkConfig.publishableKey,Authorization:'Bearer '+clubNetworkSession.access_token,'Content-Type':'application/json',...(clubNetworkClubId?{'x-cruza-club':clubNetworkClubId}:{})},body:JSON.stringify({p_session_id:clubNetworkPresenceSession,p_online:false}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive,signal:AbortSignal.timeout(1500)});}catch{}
}
window.addEventListener('pagehide',()=>{void clubNetworkLeavePresence(true);});
window.addEventListener('pageshow',event=>{if(event.persisted)clubNetworkResume();});

window.addEventListener('beforeunload',event=>{if([...clubSaveLocalErrors].some(key=>!key.startsWith('queue:'))){event.preventDefault();event.returnValue='';}});
