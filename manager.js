/* Responsable: scoped RPCs; demo mode contains only fictional fixtures. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),demo=new URLSearchParams(location.search).get('demo')==='1';
 const config=window.CLUB_CLOUD_CONFIG||{},labels={training:'Séance',composition:'Composition',report:'Bilan'};
 let data=null,tab='overview',ownerFilter='',oldOnly=false,pending=false,requestGeneration=0,loadedAt=0;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const age=d=>Math.max(0,(Date.now()-new Date(d).getTime())/86400000);
 const stamp=days=>new Date(Date.now()-days*86400000).toISOString();
 const date=d=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short'}).format(new Date(d));
 function fixtures(){
  const educators=[['c1','Camille Laurent'],['c2','Alex Martin'],['c3','Sam Moreau'],['c4','Lou Bernard'],['c5','Noa Petit'],['c6','Charlie Robin']].map(([id,name])=>({id,name,active:true}));
  const entries=[['c1','training','Conserver pour avancer','U17',0],['c2','report','Bilan collectif · Journée 7','U15',1],['c3','composition','Organisation en 4-3-3','SENIORS',2],['c4','training','Se démarquer entre les lignes','U13',3],['c1','composition','Préparer notre animation offensive','U17',4],['c5','training','Défendre ensemble','U19',5],['c2','training','Sortir du pressing','U15',6],['c3','report','Bilan collectif · Journée 6','SENIORS',9],['c6','composition','Notre organisation sans ballon','U11',15],['c6','training','Créer et utiliser les espaces','U11',18],['c4','report','Bilan collectif · Journée 5','U13',21],['c5','composition','Les repères du week-end','U19',24]];
  const summaries=window.CruzaManagerDemo.documents().map(d=>({id:d.id,owner_id:d.owner_id,kind:d.kind,title:d.title,category:d.category,team:d.stats.teamContext.team,revision:1,updated_at:d.updated_at}));
  return {access:{allowed:true,role:'director',categories:[],display_name:'Direction technique'},generated_at:new Date().toISOString(),total_documents:summaries.length+entries.filter(e=>e[1]==='composition').length,truncated:false,educators,documents:summaries.concat(entries.filter(e=>e[1]==='composition').map(([owner_id,kind,title,category,days],i)=>({id:'demo-'+i,owner_id,kind,title,category,team:category+' · Équipe 1',revision:1+(i%3),updated_at:stamp(days)}))).sort((a,b)=>b.updated_at.localeCompare(a.updated_at))};
 }
 function visible(){
  if(!data)return [];
  let docs=data.documents;
  if(demo&&$('scope').value==='formation')docs=docs.filter(d=>['U13','U15','U17','U19'].includes(d.category));
  const period=$('period').value;if(period!=='all')docs=docs.filter(d=>age(d.updated_at)<=Number(period));
  return docs;
 }
 function coaches(){
  if(!data)return [];
  if(demo&&$('scope').value==='formation'){const ids=new Set(data.documents.filter(d=>['U13','U15','U17','U19'].includes(d.category)).map(d=>d.owner_id));return data.educators.filter(c=>ids.has(c.id));}
  return data.educators;
 }
 const coachName=id=>data.educators.find(c=>c.id===id)?.name||'Éducateur';
 function setStatus(message,login=false){$('status').replaceChildren(node('p','',message));if(login){const a=node('a','','Ouvrir la connexion éducateur →');a.href='index.html?auth=login';$('status').append(a);}$('status').hidden=false;}
 const sessionKey=base=>'vestiaire-private-session:'+base+(config.clubId?'/'+config.clubId:'');
 let refreshing=null;
 function refreshSession(base,session){
  if(typeof session.refresh_token!=='string'||!session.refresh_token)return Promise.reject(Object.assign(Error('Votre session est terminée. Connectez-vous à nouveau.'),{code:'login'}));
  refreshing??=(async()=>{
   let response;
   try{response=await fetch(base+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(20000)});}catch{throw Error('Le service du club ne répond pas. Vérifiez la connexion internet.');}
   if(!response.ok){if([400,401,403].includes(response.status))sessionStorage.removeItem(sessionKey(base));throw Object.assign(Error('Votre session est terminée. Connectez-vous à nouveau.'),{code:'login'});}
   const next=await response.json();
   if(typeof next?.access_token!=='string'||typeof next?.refresh_token!=='string'||!next.user?.id||next.user.id!==session.user.id)throw Object.assign(Error('Votre session est terminée. Connectez-vous à nouveau.'),{code:'login'});
   const stored={access_token:next.access_token,refresh_token:next.refresh_token,expires_at:Number(next.expires_at)||Math.floor(Date.now()/1000)+Number(next.expires_in||3600),user:{id:next.user.id,email:next.user.email||''}};
   sessionStorage.setItem(sessionKey(base),JSON.stringify({session:stored}));
   return stored;
  })().finally(()=>{refreshing=null;});
  return refreshing;
 }
 async function rpc(name,body={}){
  let base,session;
  try{const url=new URL(config.url);if(url.protocol!=='https:'||!/^[-a-z0-9]+\.supabase\.co$/.test(url.hostname)||url.pathname!=='/'||url.search||url.hash||url.username||url.password||url.port)throw Error();base=url.origin;session=JSON.parse(sessionStorage.getItem('vestiaire-private-session:'+base+(config.clubId?'/'+config.clubId:''))||'null')?.session;}catch{throw Object.assign(Error('Cet espace nécessite la configuration du projet Supabase dédié à votre club.'),{code:'configuration'});}
  if(typeof config.publishableKey!=='string'||!config.publishableKey)throw Object.assign(Error('La clé publique du club manque.'),{code:'configuration'});
  if(!session?.access_token||!session?.user?.id||!Number.isFinite(session.expires_at))throw Object.assign(Error('Connectez-vous dans l’espace éducateur, puis revenez ici. Votre session doit être valide.'),{code:'login'});
  // Jeton bientôt expiré : on le renouvelle (comme l'espace éducateur) au lieu de redemander la connexion.
  if(session.expires_at*1000<Date.now()+15000)session=await refreshSession(base,session);
  let response;
  try{response=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:config.publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json',...(config.clubId?{'x-cruza-club':config.clubId}:{})},body:JSON.stringify(body),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(20000)});}catch{throw Error('Le service du club ne répond pas. Réessayez dans un instant.');}
  if(!response.ok){let reason={};try{reason=await response.json();}catch{}
   if(response.status===401)throw Object.assign(Error('Votre session est terminée. Connectez-vous à nouveau.'),{code:'login'});
   if(response.status===403||reason.code==='42501')throw Error('Votre compte n’a pas de droit Responsable pour cet espace. Le club doit vous attribuer un périmètre.');
   if(reason.code==='40001')throw Error('Une autre modification a été enregistrée. Actualisez avant de réessayer.');
   if(reason.code==='PGRST202')throw Error('L’espace Responsable doit être installé dans Supabase avant son utilisation.');
   throw Error('Chargement impossible pour le moment. Aucun document n’a été modifié.');
  }
  return response.status===204?null:response.json();
 }
 function validOverview(v){return v&&v.access?.allowed===true&&['director','pole'].includes(v.access.role)&&Array.isArray(v.educators)&&v.educators.every(c=>c&&typeof c.id==='string'&&typeof c.name==='string')&&Array.isArray(v.documents)&&v.documents.every(d=>d&&typeof d.id==='string'&&typeof d.owner_id==='string'&&typeof d.title==='string'&&typeof d.category==='string'&&labels[d.kind]&&Number.isFinite(new Date(d.updated_at).getTime()));}
 function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#mi-'+name);svg.setAttribute('class','mi');svg.setAttribute('aria-hidden','true');svg.append(use);return svg;
 }
 function metric(title,value,detail,symbol,kind){
  const card=node('button','metric'),badge=node('i');
  badge.append(icon(symbol));
  card.append(node('span','',title),node('strong','',value),node('small','',detail),badge,icon('chevron-right'));
  card.onclick=()=>{
   if(!kind){$('search').value='';setTab('educators');return;}
   ownerFilter='';oldOnly=false;$('kind').value=kind;$('document-search').value='';setTab('documents');
  };
  return card;
 }
 function renderMetrics(docs){
  const count=kind=>docs.filter(d=>d.kind===kind).length;
  $('metrics').replaceChildren(
   metric('Éducateurs',coaches().filter(c=>c.active).length,'Comptes actifs','users-round'),
   metric('Séances',count('training'),'Partagées','calendar-days','training'),
   metric('Compositions',count('composition'),'Partagées','trophy','composition'),
   metric('Bilans',count('report'),'Partagés','clipboard-check','report'));
 }
 function docRow(doc){
  const row=node('div','latest-item'),info=node('div','doc-info');info.append(node('strong','',doc.title),node('p','',coachName(doc.owner_id)+' · '+(doc.category||'Sans catégorie')+' · '+date(doc.updated_at)));
  const button=node('button','open-document','→');button.type='button';button.setAttribute('aria-label','Consulter '+doc.title);button.onclick=()=>preview(doc);
  const marker=node('span','doc-icon');
  marker.append(icon(doc.kind==='report'?'clipboard-check':doc.kind==='composition'?'trophy':'calendar-days'));
  row.append(marker,info,node('span','tag '+doc.kind,labels[doc.kind]),button);return row;
 }
 const portraits=new Map();
 const photoPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
 async function loadPortraits(snapshot){
  const ids=snapshot.educators.filter(coach=>coach.active).map(coach=>coach.id);
  for(let offset=0;offset<ids.length&&data===snapshot;offset+=24){
   const batch=ids.slice(offset,offset+24);
   try{
    const photos=await rpc('cruza_manager_portraits',{p_educators:batch});
    if(data!==snapshot)return;
    for(const id of batch){
     const photo=photos?.[id];
     if(typeof photo==='string'&&photo.length<=120000&&photoPattern.test(photo))portraits.set(id,photo);
    }
    renderEducators(visible());
   }catch{/* Initials remain available if the portrait service is unavailable. */}
  }
 }
 function renderEducators(docs){
  const root=$('educators-list');root.replaceChildren();
  const head=node('div','educator-row educator-head');for(const [label,cls] of [['ÉDUCATEUR',''],['CATÉGORIES',''],['PARTAGES','count'],['DERNIER PARTAGE','last-date'],['','']])head.append(node('span',cls,label));root.append(head);
  const query=$('search').value.trim().toLocaleLowerCase('fr');
  const list=coaches().filter(c=>c.name.toLocaleLowerCase('fr').includes(query));
  if(!list.length)root.append(node('p','empty','Aucun éducateur pour cette recherche.'));
  for(const coach of list){
   const own=docs.filter(d=>d.owner_id===coach.id),allOwn=data.documents.filter(d=>d.owner_id===coach.id),cats=[...new Set(allOwn.map(d=>d.category).filter(Boolean))];
   const row=node('div','educator-row'),identity=node('div','coach'),names=node('div');names.append(node('strong','',coach.name),node('small','',coach.active?'Éducateur du club':'Compte désactivé'));const statsLink=node('button','text-button educator-stat-link','Bilan et statistiques →');statsLink.setAttribute('aria-label','Voir les statistiques de '+coach.name);statsLink.onclick=()=>openReport(coach.id);names.append(statsLink);
   if(data.access.role==='director'){
    const link=node('button','text-button review-link','Fiche et entretiens');
    link.onclick=()=>document.dispatchEvent(new CustomEvent('manager-coach',{detail:coach}));
    names.append(link);
   }
   const avatar=node('span','avatar coach-portrait',coach.name.split(/\s+/).map(s=>s[0]).slice(0,2).join(''));
   const portrait=portraits.get(coach.id);
   if(portrait){
    const photo=node('img','');
    photo.alt='';
    photo.loading='lazy';
    photo.addEventListener('error',()=>photo.remove(),{once:true});
    photo.src=portrait;
    avatar.append(photo);
   }
   identity.append(avatar,names);
   const categories=node('div','categories');for(const cat of cats.slice(0,3))categories.append(node('span','category-tag',cat));if(!cats.length)categories.append(node('span','category-tag','Non renseignée'));
   const count=node('span','count');count.append(node('b','',String(own.length)),document.createTextNode(' document'+(own.length>1?'s':'')));
   const last=own[0],link=node('button','text-button','→');link.type='button';link.setAttribute('aria-label','Voir les documents de '+coach.name);link.onclick=()=>{ownerFilter=coach.id;oldOnly=false;$('kind').value='all';$('document-search').value='';setTab('documents');};
   row.append(identity,categories,count,node('span','last-date',last?date(last.updated_at):'Aucun sur la période'),link);root.append(row);
  }
 }
 function renderDocuments(docs){
  const query=$('document-search').value.trim().toLocaleLowerCase('fr'),kind=$('kind').value;
  const filtered=docs.filter(d=>(!ownerFilter||d.owner_id===ownerFilter)&&(!oldOnly||age(d.updated_at)>=14)&&(kind==='all'||d.kind===kind)&&(d.title+' '+coachName(d.owner_id)+' '+d.category).toLocaleLowerCase('fr').includes(query));
  $('documents-title').textContent=ownerFilter?'Documents · '+coachName(ownerFilter):oldOnly?'Documents partagés depuis 14 jours ou plus':'Le travail partagé';
  $('clear-filter').hidden=!ownerFilter&&!oldOnly;const root=$('documents-list');root.replaceChildren();
  for(const doc of filtered)root.append(docRow(doc));if(!filtered.length)root.append(node('p','empty','Aucun document partagé pour ces filtres.'));
 }
 function render(){
  if(!data)return;
  if(['agenda','reader'].includes(data.access.role)){
   $('content').hidden=false;document.dispatchEvent(new CustomEvent('manager-updated'));return;
  }
  const docs=visible();renderMetrics(docs);renderEducators(docs);renderDocuments(docs);
  $('latest-list').replaceChildren(...docs.slice(0,4).map(docRow));if(!docs.length)$('latest-list').append(node('p','empty','Aucun partage pour la période choisie.'));
  const older=docs.filter(d=>age(d.updated_at)>=14).length;
  $('priority-action').hidden=!older;
  $('priority-action').textContent='Revoir les partages de plus de 14 jours ('+older+') →';
  $('content').hidden=false;document.dispatchEvent(new CustomEvent('manager-updated'));
 }
 function setTab(value){
  tab=value;document.body.classList.toggle('manager-statistics-mode',tab==='statistics');document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('selected',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab));});
  for(const key of ['overview','project','educators','documents','statistics','coordination'])$(key+'-panel').hidden=tab!==key;
  $('page-title').textContent=document.querySelector('nav [data-tab="'+tab+'"] span').textContent;
  $('metrics').hidden=!['overview','documents','educators'].includes(tab);
  document.querySelector('.period-label').hidden=$('metrics').hidden;
  $('club-report').hidden=tab!=='overview'||!data;
  $('report-actions').hidden=tab!=='statistics'||!data;
  $('overviewEvent').hidden=tab!=='overview'||!data?.canPublish;
  render();
 }
 function demoPayload(doc){const source=window.CruzaManagerDemo.documents().find(d=>d.id===doc.id);if(source)return {...source.stats,notes:'Exemple fictif pour découvrir la consultation du travail partagé.'};return {category:doc.category,team:doc.team,objective:'Créer des repères communs et favoriser la prise de décision.',notes:'Exemple fictif pour découvrir la consultation du travail partagé.',blocks:[{title:'Mise en route',duration:15,objective:'Mobilité et disponibilité autour du porteur.'},{title:'Situation collective',duration:25,objective:'Trouver le joueur libre et progresser ensemble.'},{title:'Retour avec le groupe',duration:5,objective:'Identifier un repère à conserver pour la prochaine séance.'}]};}
 function payloadPreview(payload){
  const root=$('preview-content');root.replaceChildren();let count=0;
  const allowed=new Set(['objective','objectives','notes','title','name','description','instructions','coaching','theme','context','formation','team','category','duration','date','time','message','summary','strengths','improvements']);
  const names={objective:'Objectif',objectives:'Objectifs',notes:'Notes',title:'Titre',name:'Nom',description:'Description',instructions:'Consignes',coaching:'Repères éducateur',theme:'Thème',context:'Contexte',formation:'Organisation',team:'Équipe',category:'Catégorie',duration:'Durée (min)',date:'Date',time:'Heure',message:'Message',summary:'Synthèse',strengths:'Points forts',improvements:'Axes de progrès'};
  function walk(obj,depth=0){if(depth>5||count>=60||!obj||typeof obj!=='object')return;for(const [key,value] of Object.entries(obj)){if(count>=60)break;if(allowed.has(key)&&(typeof value==='string'||typeof value==='number')&&String(value).trim()){const section=node('section','preview-section');section.append(node('h3','',names[key]),node('p','',String(value).slice(0,4000)));root.append(section);count++;}else if(Array.isArray(value))value.slice(0,40).forEach(v=>walk(v,depth+1));else if(value&&typeof value==='object'&&!['photo','logo','media','state','pionExplanation'].includes(key))walk(value,depth+1);}}
  walk(payload);if(!count)root.append(node('p','empty','Ce document contient principalement des données graphiques. La synthèse textuelle ne peut pas en restituer le terrain.'));
  root.prepend(node('p','privacy-note','Synthèse textuelle de la version partagée. Les schémas tactiques ne sont pas restitués dans cette première vue.'));
 }
 async function preview(doc){
  const generation=requestGeneration;$('preview-title').textContent=doc.title;$('preview-meta').textContent=coachName(doc.owner_id)+' · '+(doc.category||'Sans catégorie')+' · version '+doc.revision+' · '+date(doc.updated_at);$('preview-content').replaceChildren(node('p','','Chargement…'));$('document-dialog').showModal();
  try{const result=demo?{payload:demoPayload(doc)}:await rpc('club_management_document',{p_document_id:doc.id});if(generation!==requestGeneration||!$('document-dialog').open)return;payloadPreview(result.payload);}
  catch(error){if(generation===requestGeneration)$('preview-content').replaceChildren(node('p','empty',error.message));}
 }
 const demoQueue=['Maxime Laurent','Clara Simon','Thomas Rivière'].map((name,i)=>({name,id:'demo-coach-'+i,email:'educateur'+(i+1)+'@example.org'}));
 const demoHistory=[];
 let affiliationsBusy=false,affiliationsGeneration=0;
 function displayRequests(requests){
  const list=$('affiliations-list');
  $('pending').textContent=requests.length;
  $('inbox').classList.toggle('has-requests',requests.length>0);
  list.replaceChildren();
  if(!requests.length)list.append(node('p','hint','Aucune demande en attente.'));
  for(const request of requests){
   const name=request.name||'Éducateur',row=node('div','request'),info=node('div');
   const initials=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('');
   info.append(node('b','',name),node('small','',request.email));
   row.append(node('span','avatar',initials),info);
   for(const accepted of [true,false]){
    const button=node('button',accepted?'accept':'deny');
    button.append(icon(accepted?'check':'x'),accepted?'Accepter':'Refuser');
    button.onclick=async()=>{
     if(affiliationsBusy||pending||!confirm((accepted?'Accepter':'Refuser')+' la demande de '+name+' ('+request.email+') ?'))return;
     affiliationsBusy=true;pending=true;$('refresh').disabled=true;
     list.querySelectorAll('button').forEach(b=>b.disabled=true);
     try{
      if(demo){
       demoQueue.splice(demoQueue.indexOf(request),1);
       demoHistory.unshift({name,status:accepted?'approved':'refused',decided_at:new Date().toISOString(),id:request.id});
      }else await rpc('cruza_decide_affiliation',{p_user:request.id,p_accept:accepted});
      affiliationsBusy=false;pending=false;await load();
     }catch(error){info.append(node('small','',error.message));}
     finally{affiliationsBusy=false;pending=false;$('refresh').disabled=false;list.querySelectorAll('button').forEach(b=>b.disabled=false);}
    };
    row.append(button);
   }
   list.append(row);
  }
 }
 async function loadAffiliations(){
  if(affiliationsBusy||data?.access?.role!=='director')return;
  const generation=affiliationsGeneration;
  affiliationsBusy=true;
  try{
   const requests=demo?demoQueue:await rpc('cruza_pending_affiliations');
   if(generation!==affiliationsGeneration)return;
   if(!Array.isArray(requests))throw Error();
   displayRequests(requests);
  }catch{
   if(generation===affiliationsGeneration){
    $('pending').textContent='–';
    $('affiliations-list').replaceChildren(node('p','hint','Demandes indisponibles. Utilisez Actualiser pour réessayer.'));
   }
  }finally{if(generation===affiliationsGeneration)affiliationsBusy=false;}
 }
 $('inbox').onclick=()=>{setTab('overview');$('affiliations').scrollIntoView({block:'center'});$('history').focus({preventScroll:true});};
 $('playbook').onclick=()=>setTab('project');
 function openReport(owner){
  setTab('statistics');
  document.dispatchEvent(new CustomEvent('manager-statistics-focus',{detail:{owner,period:$('period').value}}));
  window.scrollTo(0,0);
 }
 $('club-report').onclick=()=>openReport('');
 $('go-agenda').onclick=()=>setTab('coordination');
 $('todayOverview').textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 // Use the signed-in coach's club settings, including accounts migrated to the shared database.
 function localClub(){
  try{
   const scope=new URL(config.url).origin+(config.clubId?'/'+config.clubId:'');
   const user=JSON.parse(sessionStorage.getItem('vestiaire-private-session:'+scope))?.session?.user?.id;
   if(!user)return null;
   const binding=JSON.parse(sessionStorage.getItem('vestiaire-account-binding:'+scope));
   const legacy=binding?.userId===user&&config.preserveLegacyDrafts===true&&
    /^account-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(binding.coach?.id);
   const id=legacy?binding.coach.id:(config.clubId?'mc-'+config.clubId+'-':'account-')+user;
   const details=JSON.parse(localStorage.getItem('vestiaire-coach:'+id+':vestiaire-club-details'));
   return details?.version===1?details:null;
  }catch{return null;}
 }
 function renderClub(){
  const badge=$('club-badge'),details=demo?null:localClub();
  const saved=typeof details?.name==='string'?details.name.trim().slice(0,70):'';
  const fallback=window.CLUB_MANAGEMENT_NAME||window.CRUZA_CLUB?.name||(config.trial?'Mon club':'Stade Mayennais');
  const name=demo?'Club Horizon · Démo':saved&&saved!=='Mon club'?saved:fallback;
  $('club-name').textContent=name;
  badge.hidden=false;
  const initials=name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toLocaleUpperCase('fr-FR');
  badge.textContent=initials;
  const logo=details?.logo;
  const uploaded=typeof logo==='string'&&logo.length<=200000&&/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(logo);
  const crest=/^(stade|st)\.?\s+mayennais\b/i.test(name)?'assets/club-logo.jpg':'';
  function show(src){
   const image=new Image();
   image.alt='';
   if(src===crest)image.className='round';
   image.onerror=()=>{
    if(!badge.contains(image))return;
    if(crest&&src!==crest)show(crest);
    else badge.textContent=initials;
   };
   badge.replaceChildren(image);
   image.src=src;
  }
  if(uploaded||crest)show(uploaded?logo:crest);
 }
 async function load(){
  if(pending)return;affiliationsBusy=false;pending=true;$('refresh').disabled=true;requestGeneration++;if($('document-dialog').open)$('document-dialog').close();$('status').hidden=true;
  // Do not leave stale private data visible if authorization or connectivity changed.
  affiliationsGeneration++;$('affiliations').hidden=$('inbox').hidden=$('overviewEvent').hidden=true;
  $('report-actions').hidden=$('club-report').hidden=true;
  $('manager-name').textContent='Responsable';$('affiliations-list').replaceChildren();$('pending').textContent='';
  data=null;portraits.clear();
  document.querySelectorAll('nav [data-tab]').forEach(button=>button.hidden=true);
  $('inbox').classList.remove('has-requests');
  $('club-name').textContent='Votre club';
  $('club-badge').hidden=true;$('club-badge').replaceChildren();
  for(const id of ['latest-list','documents-list','preview-content','metrics'])$(id).replaceChildren();
  $('educators-list').replaceChildren();$('content').hidden=true;document.dispatchEvent(new CustomEvent('manager-reset'));
  try{
   const canPublish=demo||await rpc('cruza_agenda_can_publish').catch(()=>false);
   const access=demo?{allowed:true}:await rpc('club_management_access_info');
   const reader=!access?.allowed&&new URLSearchParams(location.search).get('view')==='project';
   const agendaOnly=canPublish&&!access?.allowed&&!reader;
   const result=demo?fixtures():agendaOnly||reader?{access:{role:reader?'reader':'agenda',categories:[],display_name:reader?'Éducateur':'Coordination du club'},educators:[],documents:[],generated_at:new Date().toISOString()}:await rpc('club_management_overview');
   if(!agendaOnly&&!reader&&!validOverview(result))throw Error('La réponse du service est incomplète. Réessayez.');
   if(demo)for(const r of demoHistory)if(r.status==='approved')result.educators.push({id:r.id,name:r.name,active:true});
   const director=result.access.role==='director';
   data={...result,canPublish:canPublish===true&&!reader};loadedAt=Date.now();
   document.querySelectorAll('nav [data-tab]').forEach(button=>{
    button.hidden=reader?button.dataset.tab!=='project':button.dataset.tab==='coordination'?!data.canPublish:agendaOnly;
   });
   $('schedule').hidden=!data.canPublish;
   $('affiliations').hidden=$('inbox').hidden=!director;
   $('manager-name').textContent=data.access.display_name;
   document.querySelector('.readonly').textContent=reader?'Lecture seule':'Espace responsable';
   if(reader)tab='project';else if(agendaOnly)tab='coordination';else if(!data.canPublish&&tab==='coordination')tab='overview';
   renderClub();
   $('data-date').textContent=(demo?'Exemple fictif actualisé le ':'Actualisé le ')+new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(data.generated_at));
   if(!demo){$('scope').replaceChildren(new Option(reader?'Projet du club':data.access.role==='agenda'?'Agenda du club':data.access.role==='director'?'Tout le club':data.access.categories.join(' · '),'assigned'));$('scope').disabled=true;}
   if(data.truncated){setStatus('La vue présente les 500 derniers documents autorisés sur '+data.total_documents+'. Les indicateurs concernent ces documents chargés, pas tout l’historique du club.');}
   setTab(tab);
   if(!demo&&!reader&&!agendaOnly)void loadPortraits(data);
   await loadAffiliations();
  }catch(error){setStatus(error.message,error.code==='login');$('data-date').textContent='Données indisponibles';}
  finally{pending=false;$('refresh').disabled=false;}
 }
 if(demo){$('demo-banner').hidden=false;$('scope').disabled=false;$('back-app').href='index.html?mode=local';document.querySelector('.brand').href='index.html?mode=local';}
 document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{setTab(button.dataset.tab);window.scrollTo(0,0);});
 $('refresh').onclick=load;
 $('scope').onchange=()=>{requestGeneration++;ownerFilter='';oldOnly=false;if($('document-dialog').open)$('document-dialog').close();render();};
 $('period').onchange=render;$('search').oninput=render;$('document-search').oninput=render;$('kind').onchange=render;
 $('show-documents').onclick=()=>{$('kind').value='all';$('document-search').value='';ownerFilter='';oldOnly=false;setTab('documents');};
 $('priority-action').onclick=()=>{$('kind').value='all';$('document-search').value='';ownerFilter='';oldOnly=visible().some(d=>age(d.updated_at)>=14);setTab('documents');};
 $('clear-filter').onclick=()=>{ownerFilter='';oldOnly=false;render();};
 $('close-document').onclick=()=>{requestGeneration++;$('document-dialog').close();};
 window.addEventListener('pageshow',event=>{if(event.persisted)load();});
 document.addEventListener('visibilitychange',()=>{if(!demo&&document.visibilityState==='visible'&&!document.querySelector('dialog[open]')&&Date.now()-loadedAt>300000)load();});
 if(!demo)setInterval(()=>{if(!document.hidden&&!pending)loadAffiliations();},30000);
 window.cruzaManager=Object.freeze({request:rpc,history:()=>demo?Promise.resolve(demoHistory):rpc('cruza_manager_history'),context:()=>data?{demo,canPublish:data.canPublish,access:data.access,educators:data.educators,scope:demo?$('scope').value:'assigned',key:data.generated_at,tab}:null});
 const initial=new URLSearchParams(location.search).get('view');
 setTab(['project','statistics','coordination'].includes(initial)?initial:'overview');load();
})();
