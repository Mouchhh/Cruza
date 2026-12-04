(() => {
  const form=document.querySelector('#beta-request');
  const status=document.querySelector('#beta-status');
  const button=form.querySelector('button');
  const {url,publishableKey}=window.CLUB_CLOUD_CONFIG||{};
  if(!url||!publishableKey){
    status.textContent='Le formulaire est temporairement indisponible.';
    return;
  }
  form.hidden=false;
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(button.disabled)return;
    const values=new FormData(form);
    const body={
      p_email:values.get('email').trim(),
      p_first_name:values.get('firstName').trim(),
      p_club:values.get('club').trim(),
      p_role:values.get('role'),
    };
    button.disabled=true;
    status.textContent='Envoi de la demande…';
    try{
      const response=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/cruza_request_beta',{
        method:'POST',
        headers:{apikey:publishableKey,'Content-Type':'application/json'},
        body:JSON.stringify(body),
        credentials:'omit',
        signal:AbortSignal.timeout(10000),
      });
      if(!response.ok)throw Error('Envoi non confirmé');
      form.reset();
      form.hidden=true;
      status.textContent='Demande reçue. Nous vous recontacterons à l’adresse indiquée.';
    }catch{
      status.textContent='La demande n’a pas pu être confirmée. Réessayez dans quelques instants.';
    }finally{
      button.disabled=false;
    }
  });
})();
