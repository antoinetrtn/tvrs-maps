# Développer Maps

## Une tâche isolée

Lire `AGENTS.md` et `.agents/AGENTS.md`. Depuis le clone de référence, lancer
`./tvrs start mon-idee` et ouvrir le dossier affiché. Avec une branche de travail
existante, lancer `./tvrs setup`. Dépendances locales avec Node 24, Git, Bash et
GitHub CLI. Ne pas copier de secrets de production dans un worktree.

### Lancement du Serveur de Dev
*   **Lancer l'application localement** :
    ```bash
    npm run dev:5001
    ```
    *Note : Le port standard `5173` est intentionnellement banni pour éviter des conflits ou des problèmes de cache. Utilisez toujours le port `5001`.*
*   **Aperçu UI Conquête sans backend (DEV uniquement)** :
    Ajoutez `?conquestPreview=lobby|live|finished` (ou `idle|countdown|home`, options `&ready=1&waiting=1&urgent=1&lockout=1`) à l'URL locale (`http://localhost:5001/?conquestPreview=live`).
    Ce mode alimente l'interface Conquête avec un état local interactif sans aucun appel réseau ni RPC Supabase, et est exclu du build de production (`import.meta.env.DEV` + import dynamique).


## Vérifier et livrer

1. Reproduire le problème, ajouter un test ciblé et vérifier le comportement.
2. Lancer `./tvrs check` pour la détection de fichiers sensibles, le lint avec formatage, les règles visuelles, l’accessibilité, Vitest, le build et le budget de poids.
3. Pour l’interface, arrêter le serveur local sur 5001 puis lancer `npx playwright install chromium` et `npm run test:e2e -- tests/roundFrame.spec.js`. Playwright démarre son propre serveur pour tester le bon worktree.
4. Relire le diff, commiter puis lancer `./tvrs pr`. GitHub répète les contrôles et ajoute audit npm, scénario mobile et bureau, tests PostgreSQL sur base jetable et analyse de sécurité. Attendre la revue et les résultats SonarCloud.
5. Seule `main` alimente Vercel via son intégration Git. Pour annuler une livraison, ouvrir une PR de revert et vérifier le site après fusion.

## Supabase

Créer une migration avec `npm run supabase:migration nom`, puis tester les changements sur une base jetable. Inclure un plan de restauration dans la PR. Une fusion sur `main` touchant `supabase/migrations/` déclenche le workflow de production. En cas de reprise manuelle, choisir uniquement `main`. Le workflow vérifie le projet, simule puis applique les migrations après les validations de l’environnement GitHub. Un revert de code ne restaure pas la base.

## 5. Variables d'Environnement et Secrets GitHub

Pour que les pipelines fonctionnent sur GitHub, les secrets suivants doivent être configurés dans les paramètres du dépôt (Settings > Secrets and variables > Actions) :

| Nom du Secret | Description | Source |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Jeton d'accès personnel de l'API Supabase | Compte Supabase > Access Tokens |
| `SUPABASE_DB_PASSWORD` | Mot de passe de la base de données PostgreSQL | Créé à l'initialisation du projet Supabase |
| `SUPABASE_PROJECT_REF` | Référence unique de votre projet Supabase | URL du projet ou paramètres généraux |

## Couverture des changements

Après une modification de JavaScript ou de JSX, lancer `npm run test:coverage`
puis `npm run check:coverage -- origin/main`. Ajouter les nouveaux fichiers à
l’index avant la comparaison. Corriger les lignes signalées en testant le
comportement attendu. Le contrôle GitHub utilise le commit de base de la PR
et conserve le rapport LCOV sept jours. Au moins 80 % des lignes exécutables
modifiées dans `src` hors tests doivent être couvertes. Le calcul SonarCloud
reste indépendant et peut inclure les conditions et une fenêtre historique.
