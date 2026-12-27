(() => {
  const keyFor = key => coachTeamBaseKey('cruza-match-direct:' + (window.CLUB_CLOUD_CONFIG?.clubId || 'local') + ':' + activeCoachTeam.id + ':' + key);
  const read = key => JSON.parse(localStorage.getItem(keyFor(key)) || 'null');
  const elapsed = (match, now = Date.now()) => match.elapsed + (match.started === null ? 0 : Math.max(0, now - match.started));
  const minutes = value => String(Math.min(180, Math.round(value / 60000)));
  const clock = value => [Math.floor(value / 60000), Math.floor(value / 1000) % 60].map(n => String(n).padStart(2, '0')).join(':');
  const score = (match, side) => match.events.filter(event => event.kind === side).length;
  const roster = match => {
    const field = new Set(match.players.filter(player => player.start).map(player => player.id));
    const time = new Map(), entered = new Map([...field].map(id => [id, 0]));
    for (const event of match.events.filter(event => event.kind === 'sub')) {
      time.set(event.player, (time.get(event.player) || 0) + event.at - entered.get(event.player));
      entered.delete(event.player);
      field.delete(event.player);
      field.add(event.entrant);
      entered.set(event.entrant, event.at);
    }
    for (const [id, start] of entered) time.set(id, (time.get(id) || 0) + elapsed(match) - start);
    return {field, time};
  };
  const actions = Object.entries({home:'But équipe',away:'But adverse',chance:'Occasion',danger:'Occasion adverse',yellow:'Carton jaune',red:'Carton rouge',sub:'Remplacement',note:'Note libre'});
  let dialog;
  function open(event, key) {
    if (dialog?.open || !workspaceNavigationCanLeave()) return;
    const sessionGeneration = clubNetworkGeneration;
    let match;
    try { match = read(key); } catch { notify('Le direct enregistré est illisible.'); return; }
    if (!match) {
      const board = matchContinuity.sourceFor(event);
      const players = (board?.players || []).filter(player => player.id && player.name?.trim());
      if (!players.some(player => player.role !== 'sub')) {
        notify('Renseignez les noms des titulaires dans la composition de ce match.');
        return;
      }
      match = {phase:1, elapsed:0, started:null, events:[], players:players.map(player => ({
        id:player.id, name:player.name, number:String(player.number), squadPlayerId:playerStatsResolve(player)?.id, start:player.role !== 'sub',
      }))};
    }
    dialog = el('dialog','match-direct');
    const status = el('p','hint');
    status.setAttribute('role','status');
    function change(next) {
      try {
        if (sessionGeneration !== clubNetworkGeneration) throw Error('Session terminée');
        const previous = read(key);
        if (previous && previous.version !== match.version) throw Error('Ce direct a changé dans un autre onglet. Fermez puis rouvrez le direct.');
        next.version = crypto.randomUUID();
        localStorage.setItem(keyFor(key),JSON.stringify(next));
        match = next;
        status.textContent = '';
        paint();
      } catch (error) {
        status.textContent = error.name === 'QuotaExceededError' ? 'Stockage plein. La dernière action n’a pas été enregistrée.' : 'Enregistrement impossible. Rouvrez le direct avant de réessayer.';
      }
    }
    function button(label, action, style = 'export') {
      const b = el('button',style,label);
      b.type = 'button'; b.onclick = action; return b;
    }
    const board = el('div','match-direct-board'), timer = el('strong','match-direct-clock');
    const result = el('strong','match-direct-score'), phase = el('p');
    const title = matchContinuity.matchName('causerie',matchContinuity.sourceFor(event),event) || event.title;
    board.append(el('h2','',title),result,timer,phase);
    dialog.setAttribute('aria-label','Match en direct');
    const controls = el('div','match-direct-actions'), form = el('form','match-direct-form');
    const feed = el('ol','match-direct-feed');
    function eventForm(kind, label) {
      if (match.events.length >= 100) {status.textContent = 'Le fil du match a atteint 100 actions.';return;}
      const at = elapsed(match);
      const {field} = roster(match);
      const onField = match.players.filter(p=>field.has(p.id));
      form.replaceChildren(el('strong','',clock(at)+' · '+label));
      const choice = (caption, players, optional=false) => {
        const wrap = el('label','',caption), select = el('select');
        select.append(new Option(optional?'Non précisé':'Choisir un joueur',''),
          ...players.map(p=>new Option([p.number,p.name].filter(Boolean).join(' · '),p.id)));
        select.required = !optional;
        wrap.append(select); form.append(wrap); return select;
      };
      const player = ['away','danger','note'].includes(kind) ? null :
        choice(kind==='sub'?'Sortant':kind==='home'?'Buteur':'Joueur',onField,kind==='chance');
      const entrant = kind==='sub' ? choice('Entrant',match.players.filter(p=>!field.has(p.id))) : null;
      const assist = kind==='home' ? choice('Passe décisive (facultatif)',onField,true) : null;
      if (assist) player.onchange = () => {
        if (assist.value===player.value) assist.value='';
        for (const opt of assist.options) opt.disabled=!!opt.value && opt.value===player.value;
      };
      const detail = el('input');
      detail.maxLength=180;
      detail.placeholder='Ex. Pressing efficace côté droit';
      detail.required=kind==='note';
      const wrap=el('label','',detail.required?'Observation':'Détail (facultatif)');
      wrap.append(detail);
      const closeForm=()=>{form.hidden=true;controls.hidden=false;};
      const submit=button('Confirmer',null,'primary');
      submit.type='submit';
      form.append(wrap,submit,button('Annuler',closeForm));
      form.onsubmit = e => {
        e.preventDefault();
        if (detail.required && !detail.value.trim()) return detail.focus();
        const action={kind,at,player:player?.value,entrant:entrant?.value,assist:assist?.value,detail:detail.value.trim()};
        change({...match,events:[...match.events,action]});
        if (match.events.at(-1)===action) closeForm();
      };
      controls.hidden=true;
      form.hidden=false;
      dialog.scrollTop=0;
    }
    const name = id => match.players.find(player=>player.id===id)?.name || '';
    function paint() {
      const done = match.phase === 3, breakTime = match.phase === 0;
      const started = Boolean(match.version);
      result.textContent = score(match,'home')+' – '+score(match,'away');
      timer.textContent = clock(elapsed(match));
      phase.textContent = done?'Terminé':breakTime?'Mi-temps':!started?'Avant-match':match.phase===1?'1re période':'2e période';
      controls.replaceChildren();
      if (done) controls.append(button('Ouvrir le bilan',()=>{
        dialog.close();
        matchContinuity.openEvent('report',key,next=>applyResult(next,match));
      },'primary'));
      else {
        controls.append(button(match.started!==null?'Pause':breakTime?'Démarrer la 2e période':started?'Reprendre':'Démarrer',()=>{
          change(match.started!==null?{...match,elapsed:elapsed(match),started:null}:{...match,phase:breakTime?2:match.phase,started:Date.now()});
        },'primary'));
        if (started && !breakTime) {
          for (const [kind,label] of actions) {
            const b = button(label,()=>eventForm(kind,label));
            if (kind==='sub') b.disabled = roster(match).field.size === match.players.length;
            b.dataset.action=kind;controls.append(b);
          }
          if (match.phase===1) controls.append(button('Mi-temps',()=>{form.hidden=true;change({...match,phase:0,halfCount:match.events.length,halfFor:score(match,'home'),halfAgainst:score(match,'away'),elapsed:elapsed(match),started:null});}));
        }
        if (started) controls.append(button('Terminer',()=>{
          if (confirm('Terminer ce match ?')) {form.hidden=true;change({...match,phase:3,elapsed:elapsed(match),started:null});}
        }));
        if (!breakTime && match.events.length) controls.append(button('Annuler la dernière action',()=>{
          const events=match.events.slice(0,-1);
          const next={...match,events};
          if (match.phase===2 && match.halfCount>events.length) {
            next.halfCount=events.length;
            next.halfFor=score(next,'home');
            next.halfAgainst=score(next,'away');
          }
          change(next);
        }));
      }
      feed.replaceChildren(...match.events.slice().reverse().map(e=>el('li','',
        [clock(e.at),actions.find(([kind])=>kind===e.kind)?.[1],name(e.player),e.entrant?'→ '+name(e.entrant):'',e.assist?'Passe de '+name(e.assist):'',e.detail].filter(Boolean).join(' · ')
      )));
    }
    form.hidden = true;
    form.onsubmit = e => e.preventDefault();
    dialog.append(button('Fermer le direct',()=>dialog.close()),board,controls,form,status,el('h3','','Fil du match'),feed);
    document.body.append(dialog);
    dialog.showModal();
    paint();
    const update = setInterval(()=>timer.textContent=clock(elapsed(match)),250);
    dialog.addEventListener('close',()=>{clearInterval(update);dialog.remove();dialog=null;updateLabels();reminder();},{once:true});
    const checkSession = () => {if (sessionGeneration !== clubNetworkGeneration) dialog.close();};
    document.addEventListener('club-binding-changed',checkSession);
    dialog.addEventListener('close',()=>document.removeEventListener('club-binding-changed',checkSession),{once:true});
  }
  function applyResult(next, match) {
    const fill = (target,key,value) => {if (target[key] === '' || target[key] == null) target[key]=value;};
    fill(next.info,'goalsFor',String(score(match,'home')));
    fill(next.info,'goalsAgainst',String(score(match,'away')));
    if(match.halfFor!=null){
      fill(next.info,'halfFor',String(match.halfFor));
      fill(next.info,'halfAgainst',String(match.halfAgainst));
    }
    const {time} = roster(match);
    if(!next.players.length){
      next.players = match.players.map(p=>({
        id:p.id,name:p.name,number:p.number,squadPlayerId:p.squadPlayerId,
        role:p.start?'Titulaire':time.has(p.id)?'Impacteur / Finisseur':'Non entré',
        minutes:'',score:'',note:'',objective:'',
      }));
    }
    if(!next.events.length){
      const linked = id => match.players.find(p=>p.id===id)?.squadPlayerId;
      const types = {chance:'Occasion',danger:'Occasion',note:'Autre',home:'But pour',away:'But contre',yellow:'Carton',red:'Carton',sub:'Changement'};
      next.events=match.events.slice(0,100).map(e=>({
        minute:String(Math.min(180,Math.floor(e.at / 60000))),type:types[e.kind],detail:[e.kind==='danger'?'Occasion adverse':'',e.detail].filter(Boolean).join(' · '),
        playerId:linked(e.player),secondPlayerId:linked(e.entrant),assisterId:linked(e.assist),
        assisterName:match.players.find(p=>p.id===e.assist)?.name,
        playerName:match.players.find(p=>p.id===e.player)?.name,
        secondPlayerName:match.players.find(p=>p.id===e.entrant)?.name,
        ...(e.kind==='red'||e.kind==='yellow'?{card:e.kind}:{}),
      }));
    }
    for (const player of next.players) {
      const live = match.players.find(p=>p.id===player.id || (p.squadPlayerId && p.squadPlayerId===player.squadPlayerId)) ||
        (match.players.filter(p=>p.name===player.name).length===1 && next.players.filter(p=>p.name===player.name).length===1
          ? match.players.find(p=>p.name===player.name):null);
      if (!live) continue;
      fill(player,'minutes',minutes(time.get(live.id)||0));
      fill(player,'assists',String(match.events.filter(e=>e.kind==='home'&&e.assist===live.id).length));
      for (const [field,kind] of [['goals','home'],['yellowCards','yellow'],['redCards','red']])
        fill(player,field,String(match.events.filter(e=>e.kind===kind&&e.player===live.id).length));
    }
    return next;
  }
  function label(button) {
    try {
      const saved = read(button.dataset.directKey);
      button.textContent = !saved?'Lancer le direct':saved.phase===3?'Revoir le direct':'Reprendre le direct';
    } catch {}
  }
  function updateLabels() {document.querySelectorAll('[data-direct-key]').forEach(label);}
  function addButton(host,event,key) {
    const button = el('button','primary','Lancer le direct');
    button.type = 'button';
    button.dataset.directKey=key;
    label(button);
    button.onclick = ()=>open(event,key);
    host.append(button);
  }
  let afterTalk;
  const dismissed = new Set();
  function reminder() {
    const home = $('club-home'), old = $('match-direct-alert');
    if (!home || !clubNetworkBound()) {
      old?.remove(); $('match-direct-reminder')?.remove(); afterTalk=null; return;
    }
    const now = homeClubNow().minutes;
    const rows = matchContinuity.events().map(event=>{
      const key=matchContinuity.eventKey(event);
      const delta=Date.parse(event.date+'T'+event.time+':00Z')/60000-now;
      try {return {event,key,delta,saved:read(key)};} catch {return null;}
    }).filter(r=>r && r.key && r.saved?.phase!==3)
      .sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
    const near=rows.find(r=>r.delta>=-15 && r.delta<=45);
    const current=near || rows.find(r=>r.saved);
    const existing=$('match-direct-reminder');
    const stamp=current && JSON.stringify([activeCoach.id,activeCoachTeam.id,current.key,current.event.title,current.event.time,current.event.location,!!current.saved]);
    if (existing?.dataset.match!==stamp) {
      existing?.remove();
      if(current){
        const {event,key,saved}=current;
        const card=el('section','match-direct-reminder');
        card.id='match-direct-reminder'; card.dataset.match=stamp;
        card.append(el('strong','',saved?'Direct à reprendre':'Coup d’envoi · '+event.time),el('p','',[event.title,event.location].filter(Boolean).join(' · ')));
        addButton(card,event,key);home.prepend(card);
      }
    }
    const talk=rows.find(r=>r.key===afterTalk && !r.saved && r.delta>=-15);
    const target=talk || rows.find(r=>!r.saved && r.delta>=-15 && r.delta<=10);
    if(!target || dialog?.open){old?.remove();return;}
    const {event,key,delta}=target;
    const token=JSON.stringify([activeCoach.id,activeCoachTeam.id,key,event.date,event.time,talk?'talk':delta>0?'soon':'now']);
    if(dismissed.has(token)){old?.remove();return;}
    const title=talk?'Causerie enregistrée':delta>0?'Coup d’envoi dans '+delta+' min':'Prêt pour le coup d’envoi ?';
    if(old?.dataset.token===token){old.querySelector('strong').textContent=title;return;}
    old?.remove();
    const card=el('aside','live-nudge');
    card.id='match-direct-alert';card.dataset.token=token;
    card.setAttribute('aria-label','Rappel du direct');
    const heading=el('strong','',title);
    heading.setAttribute('role','status');
    card.append(el('small','','●  LIVE MATCH'),heading,el('p','',[event.title,event.date!==homeClubNow().day?event.date.split('-').reverse().join('/'):'',event.time].filter(Boolean).join(' · ')));
    addButton(card,event,key);
    const launch=card.querySelector('button');
    launch.onclick=()=>{
      if(!clubNetworkBound() || card!==$('match-direct-alert'))return;
      reminder();
      if(!card.isConnected)return;
      open(event,key);
      if(dialog?.open){afterTalk=null;dismissed.add(token);card.remove();}
    };
    const later=el('button','','Plus tard');
    later.onclick=()=>{dismissed.add(token);afterTalk=null;card.remove();};
    card.append(later);document.body.append(card);
  }
  document.addEventListener('document-completed',({detail:d})=>{
    if(d?.kind!=='causerie'||!d.id||d.coachId!==activeCoach.id||d.teamId!==activeCoachTeam.id)return;
    const board=saves.find(s=>s.state.documentId===d.id)?.state;
    const event=board && matchContinuity.findEvent('causerie',board);
    if(event){afterTalk=matchContinuity.eventKey(event);reminder();}
  });
  document.addEventListener('club-binding-changed',()=>{
    afterTalk=null;dismissed.clear();$('match-direct-alert')?.remove();$('match-direct-reminder')?.remove();
  });
  window.matchDirect = { addButton, reminder };
  document.addEventListener('DOMContentLoaded',()=>{
    document.addEventListener('club-session-ready',reminder);
    document.addEventListener('visibilitychange',reminder);
    setInterval(reminder,30000);
    reminder();
  });
})();
