(() => {
 const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const localTime=date=>new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(date);
 function paris(day,time){
   const utc=Date.parse(day+'T'+time+':00Z');
   const [h,m]=localTime(utc).split(':').map(Number);
   const shift=(h*60+m-utc/60000%1440+1440)%1440;
   return new Date(utc-shift*60000).toISOString();
 }
 const tab=$('view-invites'), home=$('club-home');
 const box=el('section','invite-box');
 box.id='invite-page';box.hidden=true;
 home.prepend(box);
 let clean=()=>{};
 function exit(){
   if(box.hidden)return;
   clean();box.hidden=true;box.replaceChildren();
   document.body.classList.remove('invites-mode');
   tab.classList.remove('active');tab.setAttribute('aria-pressed','false');
   if(document.body.classList.contains('home-mode')){
     $('view-home').classList.add('active');$('view-home').setAttribute('aria-pressed','true');
   }
 }
 function openInvites(event){
   workspaceNavigation.run('view-home',()=>{
     exit();
     document.body.classList.add('invites-mode');
     box.hidden=false;
     $('view-home').classList.remove('active');$('view-home').setAttribute('aria-pressed','false');
     tab.classList.add('active');tab.setAttribute('aria-pressed','true');
     display(event);
     window.scrollTo(0,0);
   });
 }
 tab.onclick=()=>openInvites();
 document.addEventListener('click',e=>{
   const target=e.target.closest('#workspace-navigation>button,.brand');
   if(target && target!==tab)exit();
 },true);
 document.addEventListener('club-binding-changed',exit);
 new MutationObserver(()=>{if(home.hidden)exit();}).observe(home,{attributes:true,attributeFilter:['hidden']});
 function display(event){
   const team=activeCoachTeam.id, club=clubNetworkClubId, generation=clubNetworkGeneration;
   const action=(text,fn)=>{const b=el('button','',text);b.type='button';b.onclick=fn;return b;};
   const title=el('h1','','Présences & Convocations');
   const header=el('header','iv-heading');
   header.append(el('small','',activeCoachTeam.label||activeCoachTeam.category||'Mon équipe'),title);
   box.append(header);
   if(!clubNetworkBound()){
     box.append(el('p','','Connectez-vous à votre club pour consulter les réponses des familles.'));
     return;
   }
   const pick=el('select');pick.setAttribute('aria-label','Match ou séance');
   const today=homeClubNow().day;
   const matches=matchContinuity.events().filter(e=>e.date>=today);
   if(event)matches.unshift(event);
   const options=[...matches.map(e=>({...e,kind:'match',key:matchContinuity.eventKey(e)})),
     ...playerAttendanceSessions.events({from:today,to:agendaCalendarAdd(today,42),includeFuture:true})
       .filter(event=>event.time && event.status!=='cancelled')
       .map(event=>({...event,key:'training:agenda:'+playerAttendanceSessions.occurrenceKey(event)}))]
     .filter((e,i,a)=>a.findIndex(x=>x.key===e.key)===i)
     .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
   const filters=el('div','iv-filters'),detail=el('div','iv-detail'),empty=el('div','iv-empty');
   box.append(filters,empty,detail);
   const time=el('input'),place=el('input'),fixtureName=el('h2','iv-fixture');
   time.type='time';place.maxLength=180;place.placeholder='Ex. Parking du club';
   const label=(txt,field)=>{const l=el('label','',txt);l.append(field);return l;};
   const list=el('div'),status=el('p'),summary=el('div','iv-metrics');
   status.setAttribute('role','status');
   const links=new Map();
   let request=0;
   async function load(reset=false){
    const seq=++request,s=options[pick.value],fixture=s.key;
    fixtureName.textContent=s.title;
    const valid=()=>seq===request && !box.hidden && generation===clubNetworkGeneration && team===activeCoachTeam.id;
    const path='/rest/v1/cruza_invites';
    const eq=x=>'eq.'+encodeURIComponent(x);
    const query=path+'?club='+eq(club)+'&team='+eq(team)+(s.kind==='training'?'&kind=eq.training&starts='+eq(paris(s.date,s.time)):'&fixture='+eq(fixture));
    list.replaceChildren();summary.textContent='';status.textContent='Chargement…';
    try{
     const rows=await clubNetworkRequest(query+'&select=fixture,player,meeting,place,answer,travel,seats,respondent');
     if(!valid())return;
     if(reset){time.value=rows.length?localTime(new Date(rows[0].meeting)):s.time;place.value=rows[0]?.place||s.location||'';}
     status.textContent='';
     const metrics=[['Convoqués',rows.length],['Présents',rows.filter(r=>r.answer==='yes').length],
       ['Absents',rows.filter(r=>r.answer==='no').length],['À confirmer',rows.filter(r=>!r.answer||r.answer==='maybe').length]];
     if(s.kind==='match')metrics.push(['Places proposées',rows.reduce((n,r)=>n+r.seats,0)],['Places demandées',rows.filter(r=>r.travel==='ride').length]);
     for(const [caption,value] of metrics){
       const tile=el('div');tile.append(el('strong','',String(value)),el('span','',caption));summary.append(tile);
     }
     if(!squadPlayers().length)status.textContent='Ajoutez des joueurs dans Votre effectif.';
     for(const p of squadPlayers()){
      const r=rows.find(x=>x.player===p.id && x.fixture===fixture)||rows.find(x=>x.player===p.id),id=JSON.stringify([fixture,p.id]);
      const row=el('section'),info=el('div');
      info.append(el('b','',p.name||squadDisplayName(p)),el('small','',r?[({yes:'Présent',no:'Absent',maybe:'À confirmer'})[r.answer]||'En attente',r.respondent==='parent'?'Parent':r.respondent==='player'?'Joueur':'',r.seats?r.seats+' places':r.travel==='ride'?'Place demandée':''].filter(Boolean).join(' · '):'Non convoqué'));
      row.append(info);
      const create=async()=>{
       if(!valid())return;
       if(!time.value||time.value>s.time){status.textContent='Choisissez une heure de rendez-vous au plus tard au début de l’événement.';return;}
       if(s.kind==='match'&&!place.value.trim()){status.textContent='Précisez le lieu de rendez-vous du match.';return;}
       if(r&&!confirm('Remplacer le lien privé ? Le précédent sera désactivé. Un changement de rendez-vous efface la réponse.'))return;
       const starts=paris(s.date,s.time),meeting=paris(s.date,time.value);
       const token=hex(crypto.getRandomValues(new Uint8Array(32)));
       const digest=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
       if(!valid())return;
       const data={digest,starts,meeting,place:s.kind==='match'?place.value.trim():(r?.place||s.location?.trim()||'Terrain habituel').slice(0,180),title:s.title};
       await clubNetworkRequest(r?query+'&player='+eq(p.id)+(s.kind==='training'?'&fixture='+eq(r.fixture):''):path,{method:r?'PATCH':'POST',body:r?data:{...data,club,team,category:activeCoachTeam.category||'Sans catégorie',team_label:activeCoachTeam.label||activeCoachTeam.category||team,player_label:p.name||squadDisplayName(p),fixture,kind:s.kind,player:p.id}});
       links.set(id,new URL('convocation.html#'+token,location.href).href);
      };
      const run=fn=>async e=>{
       e.currentTarget.disabled=true;
       try{await fn();if(valid())await load();}
       catch{if(valid()){await load();status.textContent='Modification non confirmée. Vérifiez la liste.';}}
      };
      row.append(action(r?'Renouveler':'Convoquer',run(create)));
      if(r){
       row.append(action('Retirer',run(async()=>{
        if(valid()&&confirm('Révoquer ce lien et retirer la réponse ?')){
         await clubNetworkRequest(query+'&player='+eq(p.id)+(s.kind==='training'?'&fixture='+eq(r.fixture):''),{method:'DELETE'});links.delete(id);
        }
       })));
       if(links.has(id))row.append(action('Partager le lien',async()=>{
        const url=links.get(id);
        try{if(navigator.share)await navigator.share({title:s.title,url});else{await navigator.clipboard.writeText(url);status.textContent='Lien privé copié.';}}
        catch(e){if(e.name!=='AbortError')prompt('Lien privé à transmettre uniquement à cette famille',url);}
       }));
      }
      list.append(row);
     }
    }catch{if(valid())status.textContent='Convocations indisponibles. Vérifiez la connexion au club.';}
   }
   const setup=el('div','iv-setup'),players=el('div','iv-players'),tools=el('div','iv-tools');
   const placeField=label('Lieu du RDV',place);
   setup.append(label('Événement',pick),label('Heure du RDV',time),placeField);
   tools.append(el('h2','','Réponses des familles'),action('Actualiser',()=>load()));
   players.append(tools,el('p','','Partagez chaque lien privé avant de quitter la page. Les changements de rendez-vous s’appliquent aux liens créés ou renouvelés.'),status,list);
   detail.append(fixtureName,setup,summary,players);
   pick.onchange=()=>load(true);
   clean=()=>{request++;links.clear();};
   function filter(kind){
     request++;pick.replaceChildren();
     placeField.hidden=kind==='training';
     setup.classList.toggle('iv-training',kind==='training');
     for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
     options.forEach((s,i)=>{
       if(s.kind===kind)pick.add(new Option(s.date.split('-').reverse().join('/')+' · '+s.time+' · '+s.title,i));
     });
     detail.hidden=!pick.length;empty.hidden=!!pick.length;
     if(!pick.length){
       empty.replaceChildren(el('h2','',kind==='match'?'Aucun match à venir':'Aucune séance à venir'),
         action(kind==='match'?'Ouvrir l’agenda':'Préparer une séance',()=>workspaceNavigation.run(kind==='match'?'view-coach-agenda':'view-training')));
       return;
     }
     if(event && kind==='match')pick.value=String(options.findIndex(o=>o.key===matchContinuity.eventKey(event)));
     time.value=options[pick.value].time;place.value=options[pick.value].location||'';
     load(true);
   }
   for(const [kind,text] of [['match','Matchs'],['training','Entraînements']]){
     const b=action(text,()=>filter(kind));b.dataset.kind=kind;filters.append(b);
   }
   filter(event || !options.length || options.some(o=>o.kind==='match') ? 'match' : 'training');
 }
 window.cruzaInviteParisTime=paris;
 window.openCruzaInvites=openInvites;
})();
