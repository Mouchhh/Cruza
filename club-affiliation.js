(() => {
 let panel, loading=false;
 const trial=Boolean(clubNetworkConfig.trial);
 const urlId=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
 const labels={
  none:'Demander un accès club',
  pending:'Demande en attente de validation',
  approved:'Ouvrir mon espace club',
  refused:'Demande refusée',
  unavailable:'Accès au club désactivé',
 };
 async function render(submit=false){
  if(loading||!clubNetworkBound()||!clubNetworkClubId)return;
  loading=true;
  const session=clubNetworkSession;
  try{
   const result=trial
    ? await clubNetworkRequest('/rest/v1/rpc/cruza_my_affiliation',{method:'POST',body:{p_club:clubNetworkConfig.affiliationClubId,p_submit:submit}})
    : await clubNetworkRequest('/rest/v1/rpc/cruza_open_trial',{method:'POST',body:{p_create:false}});
   if(clubNetworkSession?.user.id!==session.user.id||!clubNetworkBound())return;
   if(!result||(!trial&&(typeof result!=='string'||!urlId.test(result))))return;
   panel ||= el('section','report-panel club-affiliation-panel');
   panel.setAttribute('aria-label',trial?'Formule club':'Espace personnel');
   panel.replaceChildren();
   panel.append(el('h2','',trial?result.club:'Espace personnel'));
   const state=trial?result.status:'personal';
   if(state==='none')panel.append(el('p','hint','La direction du club doit valider votre demande avant de vous ouvrir les documents partagés.'));
   if(['none','approved','personal'].includes(state)){
    const button=el('button','export',labels[state]||'Revenir à mon espace personnel');
    button.type='button';
    button.onclick=async()=>{
     button.disabled=true;
     try{
      if(state==='none')await render(true);
      else clubNetworkSwitchTrial(state==='personal'?result:null);
     }catch{
      panel.append(el('p','hint','Le changement d’espace a échoué. Réessayez.'));
     }finally{button.disabled=false;}
    };
    panel.append(button);
   }else if(labels[state]){
    const status=el('p','hint',labels[state]);status.setAttribute('role','status');panel.append(status);
   }
   if(!panel.isConnected)$('club-home').prepend(panel);
  }catch(error){
   if(submit&&panel&&clubNetworkBound()){
    const status=el('p','hint','La demande n’a pas pu être envoyée. Réessayez.');status.setAttribute('role','status');panel.append(status);
   }
  }finally{loading=false;}
 }
 document.addEventListener('club-session-ready',()=>render());
 document.addEventListener('club-binding-changed',()=>{if(!clubNetworkBound()){panel?.remove();panel=null;}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
 if(trial)setInterval(()=>{if(!document.hidden)render();},30000);
})();
