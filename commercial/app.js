(() => {
  const $ = id => document.getElementById(id);
  const config = window.CLUB_CLOUD_CONFIG;
  const sources = ['Non attribué','Instagram','TikTok','Facebook','YouTube','Site vitrine','Recommandation','Autre'];
  const stages = ['Nouveau','À relancer','En discussion','Converti','Clos'];
  const form = $('lead'), status = $('status');
  let session, leads = [];
  const option = (parent, value, title = value) => parent.add(new Option(title,value));
  sources.forEach(source => option(form.elements.source,source));
  stages.forEach(stage => option(form.elements.stage,stage));
  option($('filter'),'','Tous les canaux');
  sources.forEach(source => option($('filter'),source));
  async function request(path, options = {}) {
    const response = await fetch(config.url.replace(/\/$/,'') + path, {
      method:options.method || 'GET',
      cache:'no-store',
      headers:{apikey:config.publishableKey,'Content-Type':'application/json',
        ...(session ? {Authorization:'Bearer '+session.access_token} : {}),
        ...(options.prefer ? {Prefer:options.prefer} : {})},
      body:options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    if(!response.ok)throw Error('Service indisponible ou accès refusé.');
    const data = await response.text();
    return data ? JSON.parse(data) : null;
  }
  function logout() {
    session = null; leads = [];
    form.reset(); $('login').reset();
    $('dashboard').hidden = $('logout').hidden = true; $('login').hidden = false;
    for(const id of ['metrics','channels','leads'])$(id).replaceChildren();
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
    $('channels').replaceChildren(...sources.map(source=>row([source,...counts(leads.filter(l=>l.source===source)).map(String)])));
    const filtered=leads.filter(lead=> !$('filter').value || lead.source===$('filter').value);
    $('leads').replaceChildren(...filtered.map(lead=>{
      const edit=document.createElement('button');edit.textContent='Modifier';
      edit.onclick=()=>{for(const key of ['email','name','source','stage','follow_up'])form.elements[key].value=lead[key]||'';form.elements.name.focus();};
      return row([lead.name ? lead.name+' · '+lead.email:lead.email,lead.source,lead.stage,lead.follow_up||'—',edit]);
    }));
  }
  async function load() {
    const active = session;
    const [trials, managed] = await Promise.all([
      request('/rest/v1/rpc/cruza_commercial_trials',{method:'POST',body:{}}),
      request('/rest/v1/cruza_commercial_leads?select=*&order=email'),
    ]);
    if(active!==session)return;
    const people = new Map(trials.map(person=>[person.email,{...person,source:'Non attribué',stage:'Nouveau'}]));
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
      await load();
      login.reset();login.hidden=true;$('dashboard').hidden=$('logout').hidden=false;status.textContent='';
    }catch{logout();status.textContent='Connexion impossible. Vérifiez vos identifiants et votre autorisation.';}
    finally{button.disabled=false;}
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    if(!session||button.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    data.email=data.email.trim().toLowerCase();data.name=data.name.trim();
    data.follow_up ||= null;
    const active=session;
    button.disabled=true;
    try{
      await request('/rest/v1/cruza_commercial_leads?on_conflict=email',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:data});
      if(active!==session)return;
      await load();
      form.reset();status.textContent='Prospect enregistré.';
    }catch{if(active===session)status.textContent='Enregistrement non confirmé. Réessayez ou reconnectez-vous.';}
    finally{button.disabled=false;}
  };
  $('logout').onclick=()=>{logout();status.textContent='';};
  $('filter').onchange=render;
})();
