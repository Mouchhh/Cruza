# Paiements Cruza en mode test

La vitrine peut orienter le prospect vers l'inscription ou la connexion Cruza. Dans l'application de test, la rubrique **Abonnement** apparaît dans l'espace personnel ou dans l'espace du club. Le propriétaire de l'espace personnel et le directeur du club peuvent ouvrir le paiement. Le prix est recalculé côté serveur à partir de la grille publiée.

Le test individuel propose 8 € au mois ou 79 € à la saison. Le prix club s'applique par tranche, à partir de trois places. La saison est facturée en un paiement annuel égal à dix mensualités. Le paiement club se teste sur un club déjà créé avec un directeur. Le parcours réutilise la validation d'affiliation du responsable. Chaque membre actif occupe une place, y compris le responsable qui utilise le club.

## Préparer une instance isolée

1. Utiliser une base Supabase de préproduction avec le schéma multi-clubs, l'espace personnel, la direction et les affiliations déjà installés. Appliquer `supabase/multi-clubs/017-abonnements-test.sql` sur cette instance. Cette migration conserve les limites actuelles pour les espaces personnels existants et applique les quotas de la bêta aux nouveaux espaces. Pour tester le quota, crée un compte après la migration.
2. Sur cette copie de l'application, configurer `club-cloud-config.js` avec le projet et le club de test, puis passer `window.CRUZA_BILLING_MODE` à `"test"` dans ce fichier. Pour les boutons de la vitrine de test, pointer vers `/index.html?auth=signup&utm_source=site-vitrine` pour l’éducateur et ajouter `&offre=club` pour le bouton Club.
3. Dans Stripe, utiliser exclusivement un environnement de test. Configurer le portail client pour la facturation, les moyens de paiement et la résiliation en fin de période. Laisser les changements de prix et de quantité désactivés pour ce premier parcours.
4. Déployer la fonction `cruza-billing` sur ce projet, avec la vérification JWT de la passerelle désactivée pour que Stripe puisse appeler le webhook. La fonction authentifie séparément les requêtes des éducateurs et vérifie la signature cryptographique de Stripe.
5. Dans Stripe, créer un endpoint vers `https://<projet>.supabase.co/functions/v1/cruza-billing` avec la version API `2025-08-27.basil` et les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` et `invoice.payment_failed`.
6. Renseigner les secrets `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` dans la fonction. Configurer `CRUZA_BILLING_SITE` avec l'URL de base exacte de l'application de test, sans barre finale. Les autres variables Supabase sont fournies par le projet.

## Valider le parcours

- Ouvrir un compte éducateur confirmé. Vérifier la limite d'une nouvelle causerie en gratuit, puis payer avec la carte officielle de test `4242 4242 4242 4242`. Observer l'activation après le webhook et vérifier qu'une séance peut être enregistrée.
- Rejouer une notification Stripe, puis envoyer une requête avec une signature invalide. Vérifier respectivement que le droit reste unique et que la requête est refusée.
- Tester un renouvellement refusé et une fin d'abonnement. Vérifier le retour à la lecture seule pour les documents déjà enregistrés, après la fin des droits.
- Dans l’espace personnel, réserver un nouveau club. Vérifier qu’il n’est accessible à aucun compte avant le paiement. Terminer le paiement et ouvrir le club depuis la liste des espaces du responsable. Ensuite, payer un club de test déjà existant. Vérifier que son directeur peut traiter les demandes dans la limite des places et que les utilisateurs en attente ou refusés restent hors du club. Vérifier qu'un membre ne peut pas acheter ou gérer le paiement au nom de son club.
- Tester un document partagé et une causerie privée depuis un autre compte du club. La confidentialité continue de dépendre de l'appartenance et des règles existantes.

L'instance test valide les droits serveur sur les documents. Le verrouillage des exports locaux et de la bibliothèque statique et les relances commerciales restent à raccorder. La vitrine publique garde ses liens actuels jusqu’à validation de la préproduction. Cette version ne prévoit pas de délai supplémentaire après la fin du dernier droit payé.

## Préparer le mode réel

La fonction exige que `CRUZA_BILLING_MODE=live`, la clé Stripe live et le webhook live correspondent. Les boutons restent masqués tant que le mode de l’application est nul. Avant activation, valider le webhook de bout en bout, le périmètre des quotas personnels de la migration 017 et la configuration du portail live. Les paramètres et secrets Stripe sont distincts entre le test et la production.
