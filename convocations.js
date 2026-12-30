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
 function display(event,initialKind){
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
   const scheduleActions=el('div','iv-tools');
   scheduleActions.hidden=true;
   const openAgenda=date=>workspaceNavigation.run('view-coach-agenda',()=>agendaCalendarGoToWeek(date));
   const addTraining=()=>{
     const date=el('input'), dialog=el('dialog','invite-box');
     date.type='date';date.value=options[pick.value]?.date||today;
     dialog.append(el('h2','','Ajouter une séance ponctuelle'),label('Jour de la séance',date),
       action('Préparer la séance',()=>{if(trainingDateValid(date.value)){dialog.close();agendaCalendarPrepare(date.value);}}),
       action('Annuler',()=>dialog.close()));
     dialog.onclose=()=>dialog.remove();
     document.body.append(dialog);dialog.showModal();
   };
   time.type='time';place.maxLength=180;place.placeholder='Ex. Parking du club';
   const label=(txt,field)=>{const l=el('label','',txt);l.append(field);return l;};
   const list=el('div'),status=el('p'),summary=el('div','iv-metrics');
   status.setAttribute('role','status');
   const links=new Map();
   let request=0;
   async function load(reset=false){
    const seq=++request,s=options[pick.value],fixture=s.key;
    fixtureName.textContent=s.title;
    scheduleActions.replaceChildren();
    if(s.kind==='training'){
      scheduleActions.append(action('+ Ajouter une séance',addTraining));
      if(s.recurring){
        scheduleActions.append(action('Modifier le jour ou l’heure',()=>agendaRecurringEdit(s.id)),
          action('Supprimer une séance',()=>agendaRecurringEdit(s.id,true)));
      }else scheduleActions.append(action('Modifier la séance',()=>s.open?s.open():openAgenda(s.date)));
    }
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
     const metrics=[['Présents',rows.filter(r=>r.answer==='yes').length],
       ['Absents',rows.filter(r=>r.answer==='no').length],['À confirmer',rows.filter(r=>!r.answer||r.answer==='maybe').length]];
     if(s.kind==='match')metrics.push(['Places proposées',rows.reduce((n,r)=>n+r.seats,0)],['Places demandées',rows.filter(r=>r.travel==='ride').length]);
     for(const [caption,value] of metrics){
       const tile=el('div');tile.append(el('strong','',String(value)),el('span','',caption));summary.append(tile);
     }
     const roster = new Map(squadPlayers().map(player=>[player.id,{player,category:activeCoachTeam.category||'Sans catégorie',label:activeCoachTeam.label||team}]));
     for(const other of coachTeams){
       if(other.id===team || coachTeamIsRemoved(other.id))continue;
       try{
         const records=JSON.parse(localStorage.getItem(coachTeamBaseKey('vestiaire-saves')+':team:'+other.id)||'[]');
         const directory=records.find(entry=>squadDirectoryValid(entry.state?.squadDirectory))?.state.squadDirectory;
         for(const player of directory?.players||[]){
           if(!roster.has(player.id))roster.set(player.id,{player,category:other.category||'Sans catégorie',label:other.label});
         }
       }catch{}
     }
     if(!roster.size)status.textContent='Ajoutez des joueurs dans Votre effectif.';
     const selected=new Map(), selections=new Map(), controls=el('div','iv-tools');
     const submit=action('Préparer les convocations',async()=>{
       if(!valid()||!selected.size||!checkMeeting())return;
       const targets=[...selected.values()];
       if(!confirm('Créer '+targets.length+' convocations et préparer les liens privés à partager ?'))return;
       submit.disabled=true;
       controls.inert=true;list.inert=true;
       try{
         const prepared=await Promise.all(targets.map(entry=>prepare(entry,null)));
         if(!valid())return;
         await clubNetworkRequest(path,{method:'POST',body:prepared.map(item=>item.data)});
         if(!valid())return;
         for(const item of prepared)links.set(item.id,item.url);
         await load();
         status.textContent=prepared.length+' convocations créées. Partagez chaque lien avec la famille concernée.';
       }catch{
         if(valid())status.textContent='Création non confirmée. Actualisez les réponses avant de réessayer.';
       }finally{controls.inert=false;list.inert=false;submit.disabled=!selected.size;}
     });
     const count=el('p','','0 joueur sélectionné');
     const update=()=>{
       count.textContent=selected.size+' joueur(s) sélectionné(s)';
       submit.disabled=!selected.size;
     };
     function checkMeeting(){
       if(!time.value||time.value>s.time){status.textContent='Choisissez une heure de rendez-vous au plus tard au début de l’événement.';return false;}
       if(s.kind==='match'&&!place.value.trim()){status.textContent='Précisez le lieu de rendez-vous du match.';return false;}
       return true;
     }
     async function prepare(entry,existing){
       const {player,category,label}=entry, id=JSON.stringify([fixture,player.id]);
       const starts=paris(s.date,s.time),meeting=paris(s.date,time.value);
       const location=s.kind==='match'?place.value.trim():(existing?.place||s.location?.trim()||'Terrain habituel').slice(0,180);
       const token=hex(crypto.getRandomValues(new Uint8Array(32)));
       const digest=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
       const details={digest,starts,meeting,place:location,title:s.title};
       const data=existing?details:{...details,club,team,category,team_label:label,player_label:player.name||squadDisplayName(player),fixture,kind:s.kind,player:player.id};
       return {id,data,url:new URL('convocation.html#'+token,window.location.href).href};
     }
     controls.append(count,submit);list.append(controls);update();
     for(const entry of [...roster.values()].sort((a,b)=>a.category.localeCompare(b.category,'fr',{numeric:true}))){
      const p=entry.player;
      let group=selections.get(entry.category);
      if(!group){
        const section=el('details','iv-category'), heading=el('summary','iv-tools'), toggle=el('input');
        section.open=entry.category===(activeCoachTeam.category||'Sans catégorie');
        toggle.type='checkbox';toggle.setAttribute('aria-label','Sélectionner toute la catégorie '+entry.category);
        group={section,toggle,choices:[]};selections.set(entry.category,group);
        const all=el('label','iv-select-category','Sélectionner toute la catégorie');
        all.append(toggle); all.onclick=event=>event.stopPropagation();
        heading.append(el('h3','',entry.category));
        section.append(heading,all);list.append(section);
        toggle.onchange=()=>{
          const checked=toggle.checked;
          for(const choice of group.choices){choice.checked=checked;choice.onchange();}
        };
      }
      const r=rows.find(x=>x.player===p.id && x.fixture===fixture)||rows.find(x=>x.player===p.id),id=JSON.stringify([fixture,p.id]);
      const row=el('section'),info=el('div');
      info.append(el('b','',p.name||squadDisplayName(p)),el('small','',r?[({yes:'Présent',no:'Absent',maybe:'À confirmer'})[r.answer]||'En attente',r.respondent==='parent'?'Parent':r.respondent==='player'?'Joueur':'',r.seats?r.seats+' places':r.travel==='ride'?'Place demandée':''].filter(Boolean).join(' · '):'Non convoqué'));
      row.append(info);
      const create=async()=>{
       if(!valid())return;
       if(!checkMeeting())return;
       if(r&&!confirm('Remplacer le lien privé ? Le précédent sera désactivé. Un changement de rendez-vous efface la réponse.'))return;
       const prepared=await prepare(entry,r);
       if(!valid())return;
       await clubNetworkRequest(r?query+'&player='+eq(p.id)+(s.kind==='training'?'&fixture='+eq(r.fixture):''):path,{method:r?'PATCH':'POST',body:prepared.data});
       if(valid())links.set(id,prepared.url);
      };
      const run=fn=>async e=>{
       e.currentTarget.disabled=true;
       try{await fn();if(valid())await load();}
       catch{if(valid()){await load();status.textContent='Modification non confirmée. Vérifiez la liste.';}}
      };
      if(r)row.append(action('Renouveler',run(create)));
      else{
       const choice=el('input');choice.type='checkbox';choice.setAttribute('aria-label','Convoquer '+(p.name||squadDisplayName(p)));
       group.choices.push(choice);
       choice.onchange=()=>{
        if(choice.checked)selected.set(p.id,entry);else selected.delete(p.id);
        group.toggle.checked=group.choices.every(item=>item.checked);
        group.toggle.indeterminate=!group.toggle.checked && group.choices.some(item=>item.checked);
        update();
       };
       row.prepend(choice);
      }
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
      group.section.append(row);
     }
    }catch{if(valid())status.textContent='Convocations indisponibles. Vérifiez la connexion au club.';}
   }
   const setup=el('div','iv-setup'),players=el('div','iv-players'),tools=el('div','iv-tools');
   const placeField=label('Lieu du RDV',place);
   setup.append(label('Événement',pick),label('Heure du RDV',time),placeField);
   tools.append(el('h2','','Réponses des familles'),action('Actualiser',()=>load()));
   players.append(tools,el('p','','Cochez les joueurs ou une catégorie entière, puis préparez leurs liens privés. Partagez les liens individuellement avant de quitter la page.'),status,list);
   filters.after(scheduleActions);
   detail.append(fixtureName,setup,summary,players);
   pick.onchange=()=>load(true);
   const afterChange=()=>setTimeout(()=>{
     if(box.hidden||generation!==clubNetworkGeneration)return;
     clean();box.replaceChildren();display(null,'training');
   },0);
   document.addEventListener('agenda-recurrence-updated',afterChange);
   clean=()=>{request++;links.clear();document.removeEventListener('agenda-recurrence-updated',afterChange);};
   function filter(kind){
     request++;pick.replaceChildren();
     scheduleActions.hidden=kind!=='training';
     placeField.hidden=kind==='training';
     setup.classList.toggle('iv-training',kind==='training');
     for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
     const weeks=new Map();
     const dayLabel=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'});
     options.forEach((s,i)=>{
       if(s.kind!==kind)return;
       const date=new Date(s.date+'T12:00:00Z');
       const monday=new Date(date);
       monday.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
       const key=monday.toISOString().slice(0,10);
       if(!weeks.has(key)){
         const group=el('optgroup');
         group.label='Semaine du '+dayLabel.format(monday);
         pick.append(group);weeks.set(key,group);
       }
       weeks.get(key).append(new Option(dayLabel.format(date)+' à '+s.time+' · '+s.title,i));
     });
     detail.hidden=!pick.length;empty.hidden=!!pick.length;
     if(!pick.length){
       empty.replaceChildren(el('h2','',kind==='match'?'Aucun match à venir':'Aucune séance à venir'),
         action(kind==='match'?'Ouvrir l’agenda':'Préparer une séance',()=>workspaceNavigation.run(kind==='match'?'view-coach-agenda':'view-training')));
       scheduleActions.replaceChildren();
       if(kind==='training')scheduleActions.append(action('+ Ajouter une séance',addTraining));
       return;
     }
     if(event && kind==='match')pick.value=String(options.findIndex(o=>o.key===matchContinuity.eventKey(event)));
     time.value=options[pick.value].time;place.value=options[pick.value].location||'';
     load(true);
   }
   for(const [kind,text] of [['match','Matchs'],['training','Entraînements']]){
     const b=action(text,()=>filter(kind));b.dataset.kind=kind;filters.append(b);
   }
   filter(initialKind || (event || !options.length || options.some(o=>o.kind==='match') ? 'match' : 'training'));
 }
 window.cruzaInviteParisTime=paris;
 window.openCruzaInvites=openInvites;
})();
