// Entry follows server authorization; showing the button is never the access control.
(() => {
 const nav=document.querySelector('.app-navigation');if(!nav)return;
 const visibilityRule=document.createElement('style');visibilityRule.textContent='.app-navigation>#view-management[hidden]{display:none!important}';document.head.append(visibilityRule);
 const button=document.createElement('button');button.id='view-management';button.type='button';button.hidden=true;button.textContent='Responsable';button.setAttribute('aria-label','Ouvrir l’espace Responsable');nav.append(button);
 const demo=!window.CLUB_CLOUD_CONFIG?.url&&new URLSearchParams(location.search).get('mode')==='local';
 button.onclick=()=>{if(typeof workspaceNavigationCanLeave==='function'&&!workspaceNavigationCanLeave())return;if(typeof flushCoachWorkspace==='function'&&!flushCoachWorkspace())return;location.href=demo?'manager.html?demo=1':'manager.html';};
 if(demo){button.hidden=false;return;}
 let request=0;
 async function refreshAccess(){
  const id=++request;
  button.hidden=true;
  if(typeof clubNetworkBound!=='function'||!clubNetworkBound()||clubNetworkConfig.trial)return;
  const generation=clubNetworkGeneration;
  try{
   const access=await clubNetworkRequest('/rest/v1/rpc/club_management_access_info',{method:'POST',body:{}});
   const publish=access?.allowed===true||await clubNetworkRequest('/rest/v1/rpc/cruza_agenda_can_publish',{method:'POST',body:{}});
   if(id===request&&generation===clubNetworkGeneration&&clubNetworkBound())button.hidden=publish!==true;
  }catch{/* Keep the entry hidden when permission cannot be confirmed. */}
 }
 const clear=clubNetworkClear;
 clubNetworkClear=function(...args){request++;button.hidden=true;return clear.apply(this,args);};
 document.addEventListener('club-session-ready',refreshAccess);refreshAccess();
})();
