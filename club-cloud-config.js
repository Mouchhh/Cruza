window.CLUB_CLOUD_CONFIG=Object.freeze({"url": "https://nzmkeylibdcqmgqopesu.supabase.co", "publishableKey": "sb_publishable_WvB3kBGAjwaUvLf8H5D2ZQ_fNnglQzh", "clubId": "85d0f696-1b33-4333-a27f-ae642dd32b13", "preserveLegacyDrafts": true});
window.CRUZA_BILLING_MODE=null;
window.CRUZA_TERMS=Object.freeze({url:"conditions-utilisation.html",version:"v0.1-bêta"});

// The selected trial is verified against the signed-in account before loading documents.
{
 const trial = new URLSearchParams(location.search).get('essai');
 if (trial && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(trial)) {
  window.CLUB_CLOUD_CONFIG = Object.freeze({
   ...window.CLUB_CLOUD_CONFIG, affiliationClubId: window.CLUB_CLOUD_CONFIG.clubId,
   clubId: trial, preserveLegacyDrafts: false, trial: true,
  });
 }
}

// The cloud membership is checked before an alternate club can load.
if (["test", "live"].includes(window.CRUZA_BILLING_MODE) && !window.CLUB_CLOUD_CONFIG.trial) {
 const club = new URLSearchParams(location.search).get('club');
 if (club && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(club)) {
  window.CLUB_CLOUD_CONFIG = Object.freeze({
   ...window.CLUB_CLOUD_CONFIG, clubId: club, preserveLegacyDrafts: false,
  });
 }
}
