(() => {
 const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const localTime=date=>new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(date);
 function paris(day,time){
   const utc=Date.parse(day+'T'+time+':00Z');
   const [h,m]=localTime(utc).split(':').map(Number);
   const shift=(h*60+m-utc/60000%1440+1440)%1440;
   return new Date(utc-shift*60000).toISOString();
 }
 function openInvites(event){
   if(!clubNetworkBound())return notify('Connectez-vous à votre club.');
   const team=activeCoachTeam.id, club=clubNetworkClubId, generation=clubNetworkGeneration;
   const box=el('dialog','invite-box');
   const close=()=>box.close();
   const action=(text,fn)=>{const b=el('button','',text);b.type='button';b.onclick=fn;return b;};
   const title=el('h2','','Convocations');
   const pick=el('select');pick.setAttribute('aria-label','Match ou séance');
   const matches=event?[event]:matchContinuity.events().filter(e=>e.date>=homeClubNow().day);
   const options=[...matches.map(e=>({...e,kind:'match',key:matchContinuity.eventKey(e)})),...trainingLibrary.filter(s=>trainingValid(s)&&!s.libraryOnly&&playerStatsOwns(s)&&s.date>=homeClubNow().day).map(s=>({...s,kind:'training',key:'training:'+s.id,title:s.title||'Entraînement'}))];
   if(!options.length)return notify('Ajoutez un match ou une séance dans votre agenda.');
   options.forEach((s,i)=>pick.add(new Option(s.date.split('-').reverse().join('/')+' · '+s.time+' · '+s.title,i)));
   const time=el('input'),place=el('input');
   time.type='time';place.maxLength=180;place.placeholder='Ex. Parking du club';
   const label=(txt,field)=>{const l=el('label','',txt);l.append(field);return l;};
   const list=el('div'),status=el('p'),summary=el('strong');
   status.setAttribute('role','status');
   const links=new Map();
   let request=0;
   async function load(reset=false){
    const seq=++request,s=options[pick.value],fixture=s.key;
    const valid=()=>seq===request && box.open && generation===clubNetworkGeneration && team===activeCoachTeam.id;
    const path='/rest/v1/cruza_invites';
    const eq=x=>'eq.'+encodeURIComponent(x);
    const query=path+'?club='+eq(club)+'&team='+eq(team)+'&fixture='+eq(fixture);
    list.replaceChildren();summary.textContent='';status.textContent='Chargement…';
    try{
     const rows=await clubNetworkRequest(query+'&select=player,meeting,place,answer,travel,seats,respondent');
     if(!valid())return;
     if(reset){time.value=rows.length?localTime(new Date(rows[0].meeting)):s.time;place.value=rows[0]?.place||s.location||'';}
     status.textContent='';
     const present=rows.filter(r=>r.answer==='yes').length;summary.textContent=present+(present===1?' présent':' présents')+' · '+rows.filter(r=>!r.answer).length+' en attente · '+rows.reduce((n,r)=>n+r.seats,0)+' places · '+rows.filter(r=>r.travel==='ride').length+' demandées';
     if(!squadPlayers().length)status.textContent='Ajoutez des joueurs dans Votre effectif.';
     for(const p of squadPlayers()){
      const r=rows.find(x=>x.player===p.id),id=JSON.stringify([fixture,p.id]);
      const row=el('section'),info=el('div');
      info.append(el('b','',p.name||squadDisplayName(p)),el('small','',r?[({yes:'Présent',no:'Absent',maybe:'À confirmer'})[r.answer]||'En attente',r.respondent==='parent'?'Parent':r.respondent==='player'?'Joueur':'',r.seats?r.seats+' places':r.travel==='ride'?'Place demandée':''].filter(Boolean).join(' · '):'Non convoqué'));
      row.append(info);
      const create=async()=>{
       if(!valid())return;
       if(!time.value||!place.value.trim()||time.value>s.time){status.textContent='Précisez le lieu et une heure au plus tard au début du match ou de la séance.';return;}
       if(r&&!confirm('Remplacer le lien privé ? Le précédent sera désactivé. Un changement de rendez-vous efface la réponse.'))return;
       const starts=paris(s.date,s.time),meeting=paris(s.date,time.value);
       const token=hex(crypto.getRandomValues(new Uint8Array(32)));
       const digest=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
       if(!valid())return;
       const data={digest,starts,meeting,place:place.value.trim(),title:s.title};
       await clubNetworkRequest(r?query+'&player='+eq(p.id):path,{method:r?'PATCH':'POST',body:r?data:{...data,club,team,category:activeCoachTeam.category||'Sans catégorie',team_label:activeCoachTeam.label||activeCoachTeam.category||team,player_label:p.name||squadDisplayName(p),fixture,kind:s.kind,player:p.id}});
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
         await clubNetworkRequest(query+'&player='+eq(p.id),{method:'DELETE'});links.delete(id);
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
   box.append(action('Fermer',close),title,pick,label('Rendez-vous',time),label('Lieu',place),el('p','','Réglages appliqués aux liens créés ou renouvelés. Partagez chaque lien privé avant de fermer.'),action('Actualiser les réponses',()=>load()),status,summary,list);
   pick.onchange=()=>load(true);
   document.body.append(box);box.showModal();
   document.addEventListener('club-binding-changed',close);
   box.onclose=()=>{document.removeEventListener('club-binding-changed',close);box.remove();};
   load(true);
 }
 window.openCruzaInvites=openInvites;
})();
