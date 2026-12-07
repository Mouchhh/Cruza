(() => {
  const $ = id => document.getElementById(id);
  const config = window.CLUB_CLOUD_CONFIG;
  const sources = ['Non attribué','Instagram','TikTok','Facebook','YouTube','Site vitrine','Recommandation','Autre'];
  const stages = ['Nouveau','À relancer','En discussion','Converti','Clos'];
  const form = $('lead'), status = $('status');
  const dialog = $('lead-dialog');
  const leadStatus = $('lead-status');
  const appSessionKey = 'vestiaire-private-session:' + config.url.replace(/\/$/,'') + '/' + config.clubId;
  let session, leads = [];
  const option = (parent, value, title = value) => parent.add(new Option(title,value));
  sources.forEach(source => option(form.elements.source,source));
  stages.forEach(stage => option(form.elements.stage,stage));
  option($('filter'),'','Tous les canaux');
  sources.forEach(source => option($('filter'),source));
  option($('stage-filter'),'','Toutes les étapes');
  stages.forEach(stage=>option($('stage-filter'),stage));
  async function request(path, options = {}) {
    const response = await fetch(config.url.replace(/\/$/,'') + path, {
      method:options.method || 'GET',
      cache:'no-store',
      headers:{apikey:config.publishableKey,'Content-Type':'application/json',
        ...(session ? {Authorization:'Bearer '+session.access_token} : {}),
        ...(options.prefer ? {Prefer:options.prefer} : {})},
      body:options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    if(!response.ok){
      const error=await response.json().catch(()=>({}));
      throw Object.assign(Error('Requête refusée'),{status:response.status,code:error.error_code||error.code});
    }
    const data = await response.text();
    return data ? JSON.parse(data) : null;
  }
  function logout() {
    session = null; leads = [];
    dialog.close();form.reset(); $('login').reset();
    $('dashboard').hidden = $('logout').hidden = true; $('login').hidden = false;
    for(const id of ['metrics','channels','leads','followups'])$(id).replaceChildren();
  }
  function render() {
    const today = new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const due = lead => lead.stage==='À relancer' || Boolean(lead.follow_up && lead.follow_up<=today && !['Clos','Converti'].includes(lead.stage));
    const counts = list => [list.length,list.filter(l=>l.signup_at).length,list.filter(due).length,list.filter(l=>l.stage==='Converti').length];
    $('metrics').replaceChildren(...counts(leads).map((count,index)=>{
      const card=document.createElement('div'), value=document.createElement('strong');
      value.textContent=count;card.append(value,['Contacts','Essais confirmés','À relancer','Convertis'][index]);return card;
    }));
    const row = cells => {
      const tr=document.createElement('tr');
      for(const value of cells)tr.insertCell().append(value);
      return tr;
    };
    $('channels').replaceChildren(...sources.map(source=>{
      const [total,trials,,converted]=counts(leads.filter(l=>l.source===source));
      return row([source,String(total),String(trials),String(converted)]);
    }));
    const tasks=leads.filter(due).sort((a,b)=>(a.follow_up||'').localeCompare(b.follow_up||''));
    $('followups').replaceChildren(...tasks.slice(0,5).map(lead=>{
      const item=document.createElement('div'), label=document.createElement('span'), date=document.createElement('small');
      item.className='row followup';label.textContent=lead.name||lead.email;
      date.textContent=lead.follow_up||'À planifier';label.append(date);
      item.append(label,editButton(lead,'Ouvrir'));return item;
    }));
    if(!tasks.length)$('followups').textContent='Aucune relance à traiter pour le moment.';
    if(tasks.length>5){
      const more=document.createElement('p');more.className='secondary';
      more.textContent=(tasks.length-5)+' autre(s) relance(s) dans la liste des prospects.';
      $('followups').append(more);
    }
    const query=$('search').value.trim().toLocaleLowerCase('fr');
    const filtered=leads.filter(lead=>
      (!$('filter').value || lead.source===$('filter').value) &&
      (!$('stage-filter').value || lead.stage===$('stage-filter').value) &&
      (lead.name+' '+lead.email).toLocaleLowerCase('fr').includes(query)
    );
    $('leads').replaceChildren(...filtered.map(lead=>row([
      lead.name ? lead.name+' · '+lead.email:lead.email,lead.source,lead.stage,lead.follow_up||'—',editButton(lead,'Modifier'),
    ])));
    if(!filtered.length)$('leads').append(row(['Aucun prospect pour ces filtres.','','','','']));
  }
  function openLead(lead){
    form.reset();leadStatus.textContent='';
    if(lead)for(const key of ['email','name','source','stage','follow_up','note'])form.elements[key].value=lead[key]||'';
    form.elements.email.readOnly=Boolean(lead);
    dialog.showModal();
  }
  function editButton(lead,label){
    const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent=label;
    button.onclick=()=>openLead(lead);return button;
  }
  async function load() {
    const active = session;
    const [trials, managed, attribution] = await Promise.all([
      request('/rest/v1/rpc/cruza_commercial_trials',{method:'POST',body:{}}),
      request('/rest/v1/cruza_commercial_leads?select=*&order=email'),
      request('/rest/v1/rpc/cruza_commercial_trial_sources',{method:'POST',body:{}}),
    ]);
    if(active!==session)return;
    const channelByEmail=new Map(attribution.map(person=>[person.email,person.source]));
    const people = new Map(trials.map(person=>[person.email,{...person,source:channelByEmail.get(person.email)||'Non attribué',stage:'Nouveau'}]));
    for(const lead of managed)people.set(lead.email,{...people.get(lead.email),...lead});
    leads=[...people.values()]; render();
  }
  $('login').onsubmit=async event=>{
    event.preventDefault();
    const login=event.currentTarget, button=login.querySelector('button');
    if(button.disabled)return;
    const fields=new FormData(login);
    button.disabled=true; status.textContent='Connexion…';
    try{
      session=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:fields.get('email').trim(),password:fields.get('password')}});
      await enter();
      login.reset();
    }catch(error){logout();status.textContent=loginMessage(error);}
    finally{button.disabled=false;}
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    if(!session||button.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    data.email=data.email.trim().toLowerCase();data.name=data.name.trim();data.note=data.note.trim();
    data.follow_up ||= null;
    const active=session;
    button.disabled=true;
    try{
      await request('/rest/v1/cruza_commercial_leads?on_conflict=email',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:data});
      if(active!==session)return;
      await load();
      form.reset();dialog.close();status.textContent='Prospect enregistré.';
    }catch(error){if(active===session)leadStatus.textContent=error.status===401?'Session expirée. Fermez la fiche et reconnectez-vous.':'Enregistrement non confirmé. Réessayez.';}
    finally{button.disabled=false;}
  };
  async function enter(){
    if(!await request('/rest/v1/rpc/cruza_commercial_allowed',{method:'POST',body:{}}))
      throw Object.assign(Error('Compte non autorisé'),{code:'crm_forbidden'});
    await load();
    $('login').hidden=true;$('dashboard').hidden=$('logout').hidden=false;status.textContent='';
  }
  function loginMessage(error){
    if(error.code==='crm_forbidden'||error.status===403)return 'Ce compte est connecté à Cruza mais ne possède pas l’accès au CRM.';
    if(error.code==='invalid_credentials')return 'Adresse ou mot de passe incorrect. Utilisez les identifiants de votre compte éducateur Cruza.';
    if(error.code==='email_not_confirmed')return 'Confirmez votre adresse e-mail Cruza avant de vous connecter.';
    if(error.status===429)return 'Trop de tentatives. Patientez avant de réessayer.';
    return 'Le CRM n’a pas pu charger votre accès. Réessayez ou vérifiez votre session Cruza.';
  }
  $('logout').onclick=()=>{logout();status.textContent='';};
  $('filter').onchange=$('stage-filter').onchange=$('search').oninput=render;
  $('close-lead').onclick=()=>dialog.close();
  $('new-lead').onclick=()=>openLead();
  document.querySelectorAll('[data-signup-source]').forEach(button=>{
    button.onclick=async()=>{
      const link=new URL('../index.html',location.href);
      link.searchParams.set('auth','signup');
      link.searchParams.set('utm_source',button.dataset.signupSource);
      const fallback=$('network-link'), message=$('network-status');
      try{
        await navigator.clipboard.writeText(link.href);
        fallback.hidden=true;
        message.textContent='Lien copié. Tu peux le coller dans la bio du réseau.';
      }catch{
        fallback.value=link.href;
        fallback.hidden=false;
        fallback.focus();
        fallback.select();
        message.textContent='Sélectionne et copie ce lien pour le mettre dans la bio.';
      }
    };
  });
  try{
    const existing=JSON.parse(sessionStorage.getItem(appSessionKey)||'null')?.session;
    if(existing?.access_token && existing.expires_at>Date.now()/1000+15){
      session=existing;
      $('login').querySelector('button').disabled=true;
      enter().catch(error=>{logout();status.textContent=loginMessage(error);})
        .finally(()=>$('login').querySelector('button').disabled=false);
    }
  }catch{/* The login form works independently of session storage. */}
})();
