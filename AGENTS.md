# Charte TVRS pour Codex

## Une tâche, une branche, une PR

- Depuis le dépôt de référence, lancer `./tvrs start nom-court` avec Bash, Node 24, Git et GitHub CLI. Continuer dans le dossier affiché. Cette commande récupère `origin/main`, crée un worktree indépendant et installe les dépendances et le hook. Dans une branche de tâche déjà isolée, utiliser simplement `./tvrs setup`.
- Définir un résultat vérifiable, lire les consignes locales et examiner `git status`. Garder les modifications des autres intactes. Préférer une PR courte avec un test de régression. Séparer migrations, infra et UI quand elles sont indépendantes.
- `./tvrs guard` détecte quelques fichiers sensibles et formats de clés. `./tvrs check` lance les contrôles du dépôt. Pour une modification visuelle, comparer mobile et bureau, clair et sombre, sur le rendu modifié. Pour la charte partagée, lancer aussi `node outils/maison.mjs --check` depuis tvrs.fr avec les chemins des worktrees correspondants.
- Relire le diff, commiter les fichiers voulus, puis `./tvrs pr`. Le hook teste le commit envoyé. GitHub vérifie la PR. Indiquer comportement, tests exécutés, limites et retour arrière. Attendre les contrôles GitHub, SonarCloud et les revues requises avant fusion. Ne pas désactiver les hooks, relever les seuils ou publier des secrets.
- Seule cible de PR et de livraison, `main`. Aucun push direct vers `main` ou `dev`. Un retour arrière passe par une PR de revert. Pour Maps, lire aussi `.agents/AGENTS.md`. Pour Maison, ne pas régénérer les modèles 3D sans demande.

**Atelier est le modèle par défaut de toute expérience TVRS, actuelle ou future.**
Sauf demande explicite d’une autre direction, utiliser les composants communs dès
la première page. La galerie publique de référence est https://branding.tvrs.fr/.
Le cadre et les interactions sont communs. Chaque expérience garde son sujet,
sa signature et ses outils. Étendre un composant dans `antoinetrtn/tvrs.fr`
avant de créer une variante locale. Ne pas redéfinir les variables `--tvrs-*`.

L’accueil de tvrs.fr est une exception demandée. Garder la navigation commune
et le dé en haut à droite, sans bandeau supérieur, index ni encart d’aide.
Cette exception ne s’applique ni à l’Atelier ni aux autres expériences.

## Toujours corriger à la source

- Avant de créer un rendu par mode, identifier le composant utilisé sur les autres écrans, y compris les éléments créés en JavaScript hors de React. Réutiliser la même fabrique ou les mêmes propriétés et la même feuille de style. Le mode fournit le contenu, l’ancrage et les événements. Toute variante visuelle appartient au composant partagé.
- Pour chaque nouveau consommateur, ajouter un test du rendu réel qui échoue si le composant commun est remplacé par une copie locale. Vérifier aussi les styles dans le navigateur. Sur Maps, les étiquettes de démo, de cible et de Learn utilisent la même pastille. Mesurer les traits et la luminosité au même endroit à plusieurs zooms, y compris entre les deux extrêmes.

- Toute correction d’un composant commun ou d’une interface équivalente commence dans la charte de `tvrs.fr`. Interdiction de recréer localement son comportement, ses marges, ses gestes ou une variante presque identique, même sous un autre nom. Étendre l’API commune, migrer les usages existants, supprimer les doublons et laisser à chaque site seulement ses données et sa composition propre.
- Recenser tous les consommateurs, y compris les écrans React, les fenêtres natives et les maquettes intégrées. Ajouter un test de régression au composant, vérifier clair, sombre, mobile, bureau et clavier, puis synchroniser chaque copie et son manifeste. Reconstruire aussi les applications autonomes comme Undercover. Contrôler les versions publiées et signaler toute destination non mise à jour.
- Pour toute saisie en fenêtre, charger `charte/saisie.js` via Atelier, la palette ou directement. Utiliser `tvrs-dialog tvrs-panel` ou `data-tvrs-panel` sur un panneau existant, `tvrs-actions` ou `data-tvrs-actions` pour une validation groupée. Pour un formulaire court, utiliser `tvrs-form`, `tvrs-fields` et un bouton de validation `tvrs-inverse`. Aucun calcul local de position par rapport au clavier. Le contrôle `./tvrs check` détecte les variantes locales et les écarts de copie.

## Réutilisation et choix à confirmer

- Avant de modifier une interaction, retrouver sa référence dans le dépôt et lire ses tests. Réutiliser le composant commun, ses gestes, ses seuils, le clavier et les retours haptiques. Si une variante est nécessaire, étendre le composant existant et tester les usages précédents.
- Respecter les retraits déjà demandés. Ne réintroduire aucune commande ou interaction supprimée sous une autre forme sans demande explicite.
- Si une décision reste ambiguë après examen des consignes et de l’existant, poser à Antoine un QCM court avec les options concrètes et leurs conséquences. Attendre son choix avant de modifier la partie concernée. Poursuivre les tâches indépendantes.
- Sur les grands visuels de Music et Branding, le balayage horizontal parcourt les images de la série ouverte, avec une butée à chaque extrémité. En l’absence de série visible, il change de projet. Activer ce geste uniquement sur une image fixe avec `bindImageSwipe`. Sur un modèle 3D, une carte, une vidéo en lecture ou un dessin zoomé, le geste manipule le contenu. Les carrousels restent utilisables. Les vignettes des orchidées et des cartes utilisent la même roue centrée que la barre, avec un cran par vignette parcourue. La sélection, le visuel et le retour haptique suivent le doigt dès le franchissement du cran. Le relâchement ne déclenche aucun deuxième cran. Le clic et le toucher bref retournent la carte autour de l’axe vertical (rotateY). Préparer les deux faces en petit format et remplacer chaque dessin après décodage, sans passage par un fond vide. La carte suit simultanément les deux axes, y compris les diagonales et les changements de direction en cours de geste, sans loupe. Au relâchement, la face la plus visible se repose doucement, texte à l’endroit. Sur la tranche, la carte revient à sa face de départ. Sur l’accueil, conserver les règles de `home/AGENTS.md` pour Contact et Camera.
- Pendant le défilement, conserver la distance exacte sous le doigt, y compris à la reprise du recentrage. Un seul retour haptique par changement visible. Ne pas vibrer à l’approche du cran, en double au relâchement ou en rafale pour les positions intermédiaires d’un même événement. Toujours passer par `charte/haptics.js` et respecter la réduction des animations.
- Pour chaque tirage, projeter la feuille avec `bindPaper` et suivre le geste avec `followPaper`. L’ombre suit la prise, les deux axes et le retour, sans ovale fixe ni découpe à la limite du sélecteur. Conserver la cible tactile immobile. Vérifier les deux faces et le dégagement de la légende sur petit écran.
- Vérifier ces comportements dans `outils/atelier.test.mjs` et dans les tests Chromium de `outils/qualite/sections.mjs`.

## Démarrer une expérience

Depuis `tvrs.fr` avec Node 24, lancer `node outils/experience.mjs photo "Photo"`
pour créer le site indépendant `../tvrs-photo/dist`, son guide et la bibliothèque
locale, ou `node outils/experience.mjs --ici photo "Photo"` pour une page de
`tvrs.fr/experiences/photo/`. Dans ce cas lancer `node outils/publier.mjs` et
servir `dist`. Remplacer les deux visuels de démonstration et leurs commandes
par le contenu du projet. Garder les liens de retour, le cadre et les composants
d’Atelier. Le générateur refuse d’écraser un projet existant.

Pour un site indépendant généré, synchroniser puis comparer depuis le dépôt
de référence avec `node outils/experience.mjs --sync photo` et
`node outils/experience.mjs --check photo`. Ces deux commandes laissent le
contenu de la page intact. Conserver le marqueur `.tvrs-atelier` hors de `dist`.
Les pages intégrées au site principal chargent directement la charte commune.

## Composer une page

- Sur toutes les interfaces TVRS, laisser les angles libres autour des logos,
  images, cartes, maquettes et panneaux. Ne pas ajouter de coins décoratifs
  en L, de chevrons aux quatre angles ni de traits de coupe, quel que soit
  le procédé utilisé. Conserver les repères intérieurs et les flèches de navigation.
- Écrire le moins possible. Conserver uniquement les mots qui guident une
  action, distinguent les choix ou expliquent un état utile. Ne pas répéter
  le titre ni décrire ce que montre déjà l’image. Dans le sélecteur Maison,
  aucun sous-titre sous le nom. Réserver les précisions aux options.
- Donner la place centrale à une seule chose. Sur l’accueil, c’est la composition.
  Dans Logos, c’est le dessin. Dans Maison, c’est la maquette manipulable.
  Placer les commandes en bordure. En tête, utiliser le fondu commun sans filet.
  Réserver le bouton rectangulaire bleu à l’action principale. Garder
  les liens secondaires soulignés. Pour les stickers, reprendre les étiquettes
  de PC avec un bandeau bleu et une plaque argentée. Limiter le flou
  progressif au bord du cadre et au voile des dialogues. Garder les textes
  et les repères nets.
- Composer le texte et les commandes en Archivo légèrement condensée
  (`--tvrs-text`). Réserver Crimson Pro (`--tvrs-serif`) aux grands noms en
  350, aux titres, menus et actions principales en 400. Courier reste dédié
  aux références, mesures et compteurs. Utiliser les classes de la charte
  et ses fontes locales. Garder les liens soulignés, les commandes en français,
  les accents et les unités.
- Utiliser le papier clair, l’encre sombre et le bleu du bestiaire pour les
  commandes. Le bleu web, l’ivoire, le rose et l’orange des compositions restent
  disponibles pour les affiches. Les couleurs de repérage des plans, les textures
  et la lumière de la 3D ont un sens propre.
- Reprendre le lettrage C00 et les orchidées de `home/art/` sans les redessiner,
  les étirer ou modifier le R.
  Le bouton « Vue d’ensemble » réinitialise la caméra.
- Garder les liens activables dès le premier toucher, le focus visible et
  les cibles principales de 44 px au minimum. Un état actif doit rester
  identifiable sans la couleur. Respecter la réduction des animations.

## Dock et barre mobile

À partir de 960 × 540 px, placer les commandes à gauche dans `tvrs-dock`.
En portrait tactile, conserver la barre du bas.
La sélection reste visible lors du redimensionnement. `bindLaunch` active le
dock sur les barres qui portent cette classe. Ailleurs, appeler `bindDock`
de `charte/dock.js` et, en React, rendre sa fonction de nettoyage au démontage.
Pour déplacer une commande sur écran large, utiliser `moveToDock`.
Donner aux boutons `tvrs-dock-item` une icône et un nom accessible. Préserver
les cibles pendant le survol et tester le retour à la barre mobile. Les
expériences publiques du sélecteur et de la palette viennent de `charte/sites.js`.


Pour tout accueil avec plusieurs destinations, reprendre la barre de
`outils/modele.html` et le module `charte/launch.js`. Utiliser
`bindLaunch` pour la sélection et la grande action, `bindPicker` pour une
galerie seule. Garder les deux flèches dans la barre. Sur mobile, l’action
occupe toute la largeur utile sous le sélecteur. Chaque projet fournit
ses liens, ses images et ses libellés. Ne pas ajouter de catalogue intermédiaire
ni de règles locales de taille ou de placement de la barre. Côté React,
utiliser le même cadre et `alignReel` dans les composants de navigation.
Vérifier le rendu avec deux destinations et avec une liste plus longue.

Pour toute ouverture, utiliser le film de `charte/motion/intro.js` et
`intro.css`. Le papier, la signature et le filet suivent le thème de l’appareil
dès la première image. Charger `ouverture.js` sur les pages simples, ou `scene.js` avec
`data-ready` pour attendre le premier rendu 3D. Ne pas créer de séquence locale.
Laisser le rideau et sa signature sortir ensemble. Pour retirer le chargeur
d’une scène, passer `data-ready` à `true`, puis attendre `panel.tvrsExit`.
Aucune durée de retrait locale. Tester la sortie à mi-parcours, y compris
après une préparation lente, et la réduction des animations.
L’inventaire se trouve dans `outils/chargement.mjs`. Synchroniser les quatre
applications avec `node outils/maison.mjs --sync`, puis vérifier avec `--check`.
Maison et Maps contrôlent aussi les empreintes des fichiers et les points
d’entrée dans `./tvrs check`. Ne pas modifier le manifeste à la main. Le test
quotidien compare chaque domaine public à la charte. Juju reste privé.

Dans Maison, afficher le rideau commun avant le sélecteur. Préparer
chaque scène 3D jusqu’au premier rendu et réutiliser cette scène pour le
zoom d’ouverture. Garder une sortie si WebGL ou une ressource échoue.
Le sélecteur ne contient ni « À propos » ni menu secondaire. Arcades est
l’unique lien de retour en tête. Dans une maquette, même en accès direct,
il rejoint le sélecteur. Seul le logo du sélecteur mène à tvrs.fr.
Tester le retour, le clavier et la réduction des animations à chaque changement.
Utiliser la séquence des tracés d’Atelier pendant le chargement.
Une commande de cadrage, de plan, de zoom ou
de visibilité du mobilier a une seule place, dans « Vues ». Aucun raccourci
en tête ou dans « Outils ». Ne créer aucun menu pour un outil seul. Au repos,
les actions du dock sont neutres. Réserver le fond plein aux états actifs.

Pour les menus et dialogues à sections, employer `tvrs-sections` et un corps
`tvrs-scroll` ou `role="tabpanel"`. La hauteur peut dépendre de la fenêtre,
jamais de la liste affichée. Tester les onglets les plus courts et les plus
longs. Vérifier la hauteur du panneau, les positions de son titre et de sa
navigation, le cadrage du sujet et l’accès au dernier élément par défilement.

Dans les feuilles de confirmation TVRS, « Fermer × » et Échap annulent la
confirmation et rendent la main à l’écran précédent. Ne pas ajouter de bouton
« Annuler » qui ferait doublon. Garder une seule action en bas, pleine largeur,
avec un verbe explicite. À l’ouverture, placer le focus sur la fermeture pour
éviter toute validation accidentelle. Réserver « Annuler » aux commandes qui
défont une action déjà effectuée.

## Composants CSS

Charger `charte/tvrs.css` avant la feuille locale. Les propriétés `--tvrs-*`
définissent la palette, les polices, les filets, les marges et la taille tactile.
Modifier les valeurs dans la feuille commune. Réserver les feuilles locales aux
dimensions, aux points de rupture et aux comportements propres à la page.

| Classe | Usage |
| --- | --- |
| `tvrs-ui` | Sur le body pour le papier, le texte, les liens, boutons et focus. |
| `tvrs-bar` | En-tête ou navigation à trois colonnes avec centre indépendant des côtés. |
| `tvrs-header`, `tvrs-footer` | Avec `tvrs-bar` pour les hauteurs, marges, encoches et fondus. |
| `tvrs-veil` | Fondu de l’en-tête seul, sans barre. La courbe est commune à Maps. |
| `tvrs-register` | Filet gradué seul sur une manchette intérieure. |
| `tvrs-fade`, `data-tvrs-flush` | La classe ajoute une transition floue au-dessus d'un bloc positionné. L’attribut la retire d’une barre accolée à une autre. |
| `tvrs-page`, `tvrs-stage` | Page et espace central du modèle de départ. |
| `tvrs-views`, `tvrs-slide`, `tvrs-caption` | Modes et compteur, visuel avec flèches, puis légende de galerie. |
| `tvrs-rail tvrs-strip` | Bande de vignettes avec une seule sélection `aria-current="true"` accessible par Tab. |
| `tvrs-options` | Choix textuels comme Tramé et Couleur. Indiquer l’état par aria-pressed, aria-checked, aria-selected ou aria-current. |
| `tvrs-tools` | Barre de commandes illustrées avec libellés, empilés sur mobile. |
| `tvrs-toggle` | Bouton d’ouverture avec signe + ou − piloté par aria-expanded. |
| `tvrs-display` | Nom ou grand titre de premier plan en Crimson Pro 350. |
| `tvrs-title` | Titre d’écran ou de dialogue en Crimson Pro italique 400. |
| `tvrs-menu` | Entrée de menu ou groupe de destinations en Crimson Pro 400. |
| `<tvrs-trace motif="F23">` | Entourer l’image d’Arcades pour rejouer son tracé avec `charte/traces.js`. C00, F13 et F14 suivent le même principe. Garder le lien et le texte alternatif de l’image. |
| `tvrs-meta` | Références, mesures et légendes en chasse fixe. |
| `tvrs-actions` | Groupe de boutons ou liens. Utiliser aria-pressed ou aria-current avec la valeur true pour la sélection en bleu inversé. |
| `tvrs-inverse` | Action principale rectangulaire sur fond bleu. |
| `data-tvrs-sticker` | Étiquette rectangulaire sur un bouton sans `tvrs-inverse`. Signature facultative en haut et action en bas. Garder la cible fixe. Dans Music, aligner Play à gauche dans les deux vues. |
| `tvrs-panel` | Dialogue, panneau ou menu sur papier avec filet et voile pour les dialogues. |
| `tvrs-sections`, `tvrs-scroll` | Cadre de hauteur stable et contenu défilant. Ajuster `--section-height` sur le cadre si nécessaire. |
| `tvrs-dialog` | Avec `tvrs-panel` sur un dialogue natif ou accessible en React. Utiliser `tvrs-scrim` pour un voile non natif. |
| `tvrs-panel-head` | Titre `tvrs-title` et bouton `tvrs-close` libellé « Fermer ». |

Dans les pages HTML, `charte/atelier.js` fournit `selectOption(boutons, actif)`
et `openDialog(dialogue, cibleDeFocus)`. Pour les vignettes, appeler
`watchRail(bande)` une fois puis `revealSelection(bande)` au changement de choix.
En React, utiliser les composants de
`src/components/ui` et piloter les attributs ARIA par l’état. Tester Tab, Échap,
le retour du focus, les deux thèmes système et les petits écrans.

## Thème automatique et signatures

L’interface suit le thème du système, sans sélecteur ni stockage de préférence.
Dans `charte/tvrs.css`, la palette claire sert de base. La règle
`@media (prefers-color-scheme: dark)` adapte le papier, l’encre, les commandes
et les signatures dès que le système passe au sombre.
Les affiches et les illustrations de la galerie gardent les couleurs du tirage.
Chaque application a sa signature. Pour Maison, utiliser « Arcades » (C2 compact,
`identite/signatures/F23.svg`) avec la classe `tvrs-arcades`. Le module
`outils/signature.mjs` adapte sa couleur au thème dans l’en-tête et le favicon.
La classe `tvrs-signature` reste dédiée à l’orchidée C10 et au fragment `#nuit`.
Pour Maps, utiliser la signature « Cercle »
hors bestiaire (`identite/signatures/F14.png`) avec la classe `tvrs-cercle`.
Respecter les proportions du dessin et garder le même signe en jeu et à l’accueil.
Pour les applications suivantes, privilégier les signatures hors bestiaire
dans `identite/signatures/catalogue.json`. Pour Maps, garder les couleurs
des régions, les effets du globe et les composants React existants.

## Faire évoluer les expériences

1. Placer les dépôts côte à côte. Modifier les sources communes dans
   `tvrs.fr`. Pour une demande propre à Maison, intervenir dans `tvrs-home/dist`,
   qui contient les fichiers servis. Conserver les identifiants et attributs
   utilisés par les deux scripts 3D. Comparer les sources du site publié et de
   GitHub avant de modifier Maison pour préserver la version la plus récente.
2. Depuis `tvrs.fr`, lancer `node outils/maison.mjs --sync` puis
   `node outils/maison.mjs --check`. Les chemins facultatifs sont ceux de Maison,
   Maps et de la galerie complémentaire, dans cet ordre. Maison et Maps reçoivent
   la feuille commune, les tracés, leur signature et ce guide. La galerie reçoit
   la feuille, les tracés et `atelier.js` dans `dist/charte` et garde son guide. Maps et la
   galerie sont facultatifs.
   Examiner les différences dans chaque dépôt.
3. Avec Node 24, lancer `node --test outils/accueil.test.mjs outils/atelier.test.mjs && node outils/publier.mjs`
   dans `tvrs.fr`. Son dossier dist est régénéré. Ne jamais lancer cette
   génération dans Maison.
4. Vérifier l’accueil, le dé et Logos, puis les pages / et /immersion.html
   de Maison sur écran large et étroit. Tester les plans A/B, la galerie,
   la coupe, le soleil et la visite. Garder les guides hors des dossiers publics.
   Contrôler Maps avec `npm run check` et vérifier son accueil et le jeu avant livraison.
   Dans la galerie complémentaire, lancer `node studio/verification.mjs` et `python3 studio/verification.py`.
   Après construction, lancer `TVRS_3D=1 node outils/cadre.mjs` depuis `tvrs.fr`
   pour comparer le rendu des composants à celui d’Atelier et tester la visite.
