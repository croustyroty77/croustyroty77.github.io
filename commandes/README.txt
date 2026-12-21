CROUSTY ROTY — INSTALLATION CLOUDFLARE WORKERS / D1
==================================================
Projet de préparation, pas un site publié. L'activation est désactivée par défaut.
Le menu GitHub actuel reste intact. Le code reprend les 24 références et les images
de la carte actuelle, disponibles depuis croustyroty77.github.io.
Retrait : 11h–14h30, 18h–23h ; préparation : 15 min ; heure de Paris.
Créneaux par pas de 5 min, aujourd'hui et demain.

Installation via Wrangler (Cloudflare Workers Free) :
1. Installer Node.js et Wrangler depuis les canaux officiels. Se connecter
   avec son compte Cloudflare : npx wrangler login.
2. npx wrangler d1 create crousty-roty-commandes
3. Copier l'identifiant de la base créée dans wrangler.toml.
4. npx wrangler d1 execute crousty-roty-commandes --remote --file=schema.sql
5. npx wrangler deploy
6. npx wrangler secret put ADMIN_TOKEN
   Saisir un code aléatoire robuste d'au moins 24 caractères, à conserver
   dans son gestionnaire de mots de passe. Ne pas l'ajouter au dépôt.
7. Le tableau de bord se trouve dans « Espace restaurant ».
   Tester sur un environnement distinct, avec des coordonnées fictives ;
   pour l'ouverture réelle, définir OPEN_ORDERS = "true" puis redéployer.
   Ne pas ouvrir les commandes avant les vérifications ci-dessous.

Contrôles préalables à l'ouverture réelle :
- Validation des jours de fermeture et des créneaux, des prix, des
  disponibilités et de l'information sur les allergènes.
- Ajouter les informations légales et de confidentialité du commerçant,
  confirmer la conservation des données et la mise en place d'un processus de
  traitement des demandes client. Une tâche quotidienne prévue anonymise les
  coordonnées après 7 jours et supprime les commandes après 30 jours ;
  vérifier ces délais et prévoir un archivage comptable séparé si nécessaire.
- Test de bout en bout avec deux appareils sur l'hébergement réel.
  L'hébergement Cloudflare n'a pas encore été testé ni connecté.
- Les commandes doivent être acceptées par le restaurant. Le client voit
  leur statut tant qu'il garde sa page de confirmation ouverte.
  Pas de SMS, pas de courriel, pas d'intégration caisse ou livraison.
- Ne pas remplacer le lien public ni le QR code avant un test réel réussi.
  Le lien GitHub existant pourra recevoir un bouton vers le nouveau site.

Tests techniques locaux : node test.mjs (Node 22+ avec node:sqlite).
Le test vérifie les opérations essentielles sur une base SQLite en mémoire.
