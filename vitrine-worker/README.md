# Déploiement de la vitrine avec le CRM

La configuration `wrangler.jsonc` cible le Worker existant. Avant de la déployer, créer la base D1 Cruza, renseigner son identifiant et appliquer `schema.sql`. Configurer Cloudflare Access sur `/crm-commercial*`, `/api/crm/*` et `/api/agenda`. Autoriser uniquement les deux adresses des associés, par code unique envoyé par e-mail ou via leur fournisseur d’identité existant. Renseigner `CRM_ACCESS_EMAILS` avec ces deux adresses séparées par une virgule, `CRM_ACCESS_ISSUER` avec le domaine de l’équipe Cloudflare Access et `CRM_ACCESS_AUD` avec l’identifiant d’audience de l’application. Le Worker vérifie la signature, l’audience et l’adresse du compte côté serveur. La route publique `/api/devis` accepte les dépôts. Configurer une règle Cloudflare de limitation de débit sur cette route.

Pour afficher les rendez-vous, connecter en lecture seule le calendrier qui reçoit les réservations de la vitrine. Le Worker utilise `GOOGLE_CALENDAR_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `GOOGLE_REFRESH_TOKEN`. L’autorisation OAuth doit inclure `https://www.googleapis.com/auth/calendar.events.readonly`. Les identifiants sensibles restent dans les secrets du Worker.

Après déploiement via `wrangler deploy --config wrangler.jsonc`, déposer une demande fictive sur `/devis`, puis contrôler sa réception et l’affichage du logo via `/crm-commercial`. Comparer les rendez-vous affichés avec le calendrier Google. Les clubs, devis et commandes sont partagés via D1. La maquette RH reste dans le navigateur et doit servir uniquement aux essais avec données fictives.

Tester les deux profils, dont un éducateur qui choisit WhatsApp, ainsi que l’accès refusé depuis une session tierce.
