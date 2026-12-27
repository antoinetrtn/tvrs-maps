# Quality Rules

Run before pushing:

```sh
npm run check
```

## Development server

Use `npm run dev:5001`. Port `5173` is intentionally banned for this project.

## Design system

`src/config/designSystem.js` is the source of truth for:

- theme colors;
- map/globe colors;
- glass, overlay, tint and shadow values;
- radii, spacing, transition, blur and control-size tokens.

Components and CSS files should consume CSS variables or imported design tokens. Do not add raw hex/rgb/hsl colors outside `src/config/designSystem.js` or the bootstrapping defaults in `src/index.css`.

## Globe rendering

The globe should favor stable geometry and frame rate:

- do not swap low/high-res country geometry on selection;
- do not load `countries-50m.json` in the runtime app unless the rendering strategy changes;
- do not add selected-country `pathsData` outline overlays without visual verification;
- do not add 2D light overlays or sprite/canvas glow textures over the globe.

Selection feedback should stay cheap: material color/emissive, altitude pulse, rings, and CSS transforms are preferred.

## Motion and layout

- Keep mobile/tablet pixel ratio conservative.
- Avoid negative letter spacing.
- Use existing CSS variables for transitions and repeated sizes.
- For globe drag feel, prefer wrapper-level CSS transforms over extra Three.js objects.

## Theme & Mode Modifying Rules

- **Theme Completeness**: Every theme overrides object in `src/designSystem.js` must declare overrides for all variables defined in the base `THEME` structure to avoid partial variables or broken colors when switching modes or states.
- **Independent Game Modes**: Any code modifying game layouts, filters, or scoring must be guarded by mode checks (e.g. `mode === 'learn'`, `isDepartmentMode`) to prevent regressions in other modes.
- **Mobile Layout Consistency**: Never duplicate or split mobile layouts when adding features. Use the unified compact top-HUD and visual popover dropdown system.
- **Stable Mobile Viewports**: Keep WebGL canvases fixed to un-contracted viewport dimensions (`maxWindowHeightRef`/`maxWindowWidthRef`) to prevent keyboard-resize canvas jumps, adjusting only the Point of View offsets.

## Where things live (file map)

Keep each concern in its dedicated module — do not re-inline data/constants into components.

| Concern | File |
| --- | --- |
| UI/theme color tokens, globe palette, color helpers | `src/config/designSystem.js` |
| Per-mode gameplay rules (scramble, altitude, relief, regions, region abbreviations) | `src/config/gameConfig.js` |
| Tunable non-visual constants (durations, breakpoints, timeouts, data URLs, storage keys, perf tiers) | `src/config/gameConstants.js` |
| All user-facing strings (FR/EN) + `useTranslation` | `src/config/i18n.js` |
| Geographic datasets + challenge definitions | `src/data/` (`gameData.js`, `departmentsData.js`, `riversMountainsData.js`, `usStatesData.js`, `challenges.js`) |
| 3D globe rendering (component, useGlobe* hooks, shaders/materials/labels) | `src/globe/` (`GlobeMap.jsx`, `hooks/`, `render/` — GLSL in `render/globeShaders.js`) |
| App/state hooks (game session, profile, geo data, viewport…) | `src/hooks/` |
| Pure cross-cutting helpers (normalization, geometry, gamification/XP, achievements) | `src/utils/` |
| Supabase client and services | `src/services/` |
| Shared panel/overlay CSS system | `src/styles/panelSystem.css` |

Rules:
- **No hardcoded UI strings** in components — add a key to `src/config/i18n.js` and use `t("key")`. The language toggle labels (`FR`/`EN`) are language codes, not copy, and stay literal.
- **No magic numbers** (durations, breakpoints, timeouts) inline — add them to `src/config/gameConstants.js`.
- **No duplicated lists** — region keys come from `GAME_REGIONS` (`gameConfig`); region gauge abbreviations from `getRegionAbbr`.
- **Moving a file?** Update its path keys in `RATCHET_LIMITS`/`LEGACY_BASES` (and any allowlists) in `scripts/quality-check.js`, otherwise the moved file silently falls back to the default 500-line limit.

## Theme model (single nocturnal theme)

There is one unified nocturnal pixel-art theme and no user-facing theme, accent, satellite or found-style option. The UI chrome comes from `THEME.dark` (`getThemeCssVariables`); the globe adds `GLOBE_ONLY_SETTINGS` and colours pinned to `GLOBE_PALETTE` (`getThemeColors`). Retired `localStorage` keys are purged once by `useAppTheme`.

### Globe atmosphere / load flicker

The custom inner-glow halo (Fresnel shader) is **snapped** to its theme target color on first build (`justCreatedLighting` in `updateGlobeLighting`); only later target changes lerp smoothly via `animateScene`. This avoids the "globe slowly drifts color on load" flicker. Do not reintroduce a default glow color that gets lerped from on first paint. The inner glow is intentionally hidden.

## Known tech debt (future work, not yet addressed)

Refreshed during the 2026-07 structure pass. Done since the last pass: GlobeMap
decomposed into `src/globe/` (component + 16 hooks + pure render helpers),
App.jsx slimmed to ~520 lines behind app hooks, pure XP/badge math extracted to
`src/utils/gamification.js`, `App.css`/`panelSystem.css` orphans dissolved.
Still open:

- **GameHUD prop drilling**: ~35 props (incl. learn-toggle pairs and session meta). Consider grouping into cohesive objects assembled in `useGameSessionProps` (memoized per group).
- **Design token duplication**: the `:root` defaults in `src/index.css` and `getThemeCssVariables()` in `src/config/designSystem.js` are two hand-synced lists — drift-prone. Candidate: generate the CSS defaults from the JS source (plus a staleness check in `scripts/quality-check.js`).
- **No typography scale**: font sizes are hardcoded per CSS file (~30 distinct values); add `--font-size-*` tokens and migrate opportunistically.
- **GameHUD.css size**: near its 1000-line ratchet; split along its existing section banners before the next HUD feature.
- **Cheat codes** `WIN100`/`LOSE100` in `useGameSession.handleInput` ship in production unconditionally — gate behind a debug flag.
- **Mobile/desktop learn-toggle i18n keys differ** (`show_*` vs `labels_*`) — intentional (long vs short) but worth documenting per-call.
- **Material cache growth**: per-country cap/side materials in `sharedMaterialsRef` are disposed on theme/mode change, not per selection — monitor if memory grows over very long sessions.

## Verifying the globe renders

Headless Chrome needs software WebGL: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`. Plain `--headless --disable-gpu` fails with "Error creating WebGL context" (environment limitation, not an app bug).

## CI/CD & Supabase Workflow

### Branching Model
- **`main`** : Stable production branch. Direct pushes are banned (enforced via GitHub settings). All changes must merge from `dev` via a release PR.
- **`dev`** : Staging/Development branch. Direct pushes are banned. Developers work on feature/fix branches and merge them into `dev` via PRs.
- **`feat/*` or `fix/*`** : Feature or bugfix branches branched off `dev`.

### CI Quality Pipeline
A GitHub Action (`.github/workflows/quality.yml`) runs on push/PR to `main` and `dev`. It performs:
1. `npm run format:check` (Prettier).
2. `npm run lint` (checks formatting, design tokens, bans, ESLint, and runs Knip dead code audit).
3. `npm run check:tokens` (design-token ghosts / dark drift).
4. `npm run check:css-rules` (CSS/JS design ratchet, see below).
5. `npm run check:a11y` (jsx-a11y ratchet, see below).
6. `npm run test:run` (runs all unit tests in Vitest).
7. `npm run build` (ensures Vite builds successfully).

### Quality Tooling (ESLint, Prettier, Husky, Sonar, etc.)
- **ESLint** (flat config): strict rules + react, hooks, a11y (some warn), security, promise, simple-import-sort, prettier, unused-imports.
  - `npm run lint:eslint` (reports)
  - `npm run lint:fix`
- **Prettier**: formatting standard (double quotes, 2 spaces, semi, 100 cols). `npm run format`
- **Husky + lint-staged**: fast checks on `git commit` (eslint + prettier on staged files only). Full `npm run check` on `git push`.
- **Commitlint**: enforces Conventional Commits (e.g. `feat:`, `fix:`, `chore:`) via commit-msg hook.
- **Knip**: dead code / unused exports detection.
- **SonarQube Cloud** (optional but recommended): deeper static analysis (bugs, vulnerabilities, code smells, duplication, maintainability, hotspots). See `.github/workflows/sonar.yml` and `sonar-project.properties`.
  - Requires two GitHub secrets:
    - `SONAR_TOKEN` (from sonarcloud.io → User > My Account > Security > Tokens)
    - `SONAR_ORG` (your SonarCloud organization key, e.g. "antoinetrtn" — find it under your org > Administration > Organization key)
  - Once scans run, you can connect **SonarQube MCP Server** (https://github.com/SonarSource/sonarqube-mcp-server) in your AI coding agent (Cursor, Claude, VS Code, this Grok session, etc.). This lets the agent query live quality issues, hotspots and gates during development and reviews for even stronger feedback loops.
- **Custom quality ratchets** in `scripts/quality-check.js` remain the project-specific guardrails (file sizes, no magic colors, nesting limits, globe rules, z-index, etc.).

Run `npm run check` locally before pushing (now also enforced by pre-push).

### Design & a11y ratchets (`check:css-rules`, `check:a11y`)
A *ratchet* records the **current** number of each forbidden pattern, per file, in a JSON baseline (`scripts/ratchet-baselines/`). CI fails as soon as a count **increases** (or a new file introduces one), so existing debt can only shrink and no new violation gets in. Nothing changes visually: the baseline just freezes today's state.

- `npm run check:css-rules` → `scripts/check-css-rules.mjs` (scanner: `scripts/lib/cssRulesScan.mjs`, baseline `scripts/ratchet-baselines/css-rules.json`). Rules:
  `hex-color` (outside `index.css`), `important`, `z-index-raw` (use `var(--z-…)`), `uppercase` (`text-transform: uppercase`), `radius-circular` (`50%`, `100%`, `≥100px`, `--radius-full`), `radius-large` (`> 8px`), `blur-over-4px` (CSS, tokens and JS strings), `viewport-100vh` (needs a `100dvh` twin), `glow-shadow` (box/text/drop-shadow with a non-zero blur), `cubic-bezier-raw` (use motion tokens), `duration-raw` (use `--dur-*` tokens), `outline-none` (outside `:focus-visible`/`:focus-within`), `serif-font`.
- `npm run check:a11y` → `scripts/check-a11y-ratchet.mjs` (baseline `scripts/ratchet-baselines/a11y.json`): counts every `jsx-a11y/*` finding (`click-events-have-key-events`, `no-static-element-interactions`, `control-has-associated-label`, …) per file; any `jsx-a11y` **error** fails immediately.
- Useful flags: `--list [--rule <id>]` (print every current violation), `--update` (rewrite the baseline after you **fixed** violations; it refuses to raise a count unless `--allow-increase`, which must never be used just to make CI pass).
- Legitimate exception: `/* css-rules-allow: <rule> — reason */` on the same line or the line before (`// css-rules-allow: …` in JS). Use sparingly and justify it.
- Workflow: when a PR lowers a count, run `npm run check:css-rules -- --update` (and/or `npm run check:a11y -- --update`) and commit the baseline to lock the progress.
- Known limit: `GlobeMap.jsx` still hides `pathsData`/`pathStroke` behind string concatenation to dodge a `quality-check.js` ban (audit G-18); it is left to the globe lot.

### Database Migrations (Supabase)
Any database schema changes must be version-controlled in the repository:
1. Create a migration locally: `npm run supabase:migration <name>`
2. Edit the generated SQL file under `supabase/migrations/`
3. Apply migration to the database: `npm run supabase:push` (automatically deployed on push to `dev`/`main` via GitHub Actions once GitHub secrets are configured).


## Contrôle visuel du globe et des commandes

Lancer `npx playwright test tests/graphiteNight.spec.js --workers=1` après toute modification du globe, de ses textures, des barres ou du chargement. Les captures restent dans `test-results/` pour comparaison. Le contrôle utilise une session invitée et bloque le fichier des frontières pendant la première capture.

1. **Démarrage à froid** — dans `first.png`, la Terre doit déjà être visible. Vérifier la continuité du disque, de sa taille et de son centre au passage à la 3D dans `home-light.png`. L’image initiale provient du globe Maps à 18° N et 20° E, avec la marge du cadran. Sur réseau lent, un dessin filaire occupe le même cadre pendant son téléchargement.
2. **Contraste** — comparer `round-light.png` et `round-dark.png`. Les étoiles restent visibles jusqu’aux commandes. Vérifier les flèches, le texte saisi et le chrono en ivoire. Le test mesure la luminosité des pixels sous les deux barres et contrôle le masque du flou et l’absence de graduations.
3. **Découverte** — comparer le Brésil sélectionné puis trouvé dans `discovery.png`. Les verts et ocres sont déjà distincts avant la réponse. Seul le pays trouvé doit s’éclairer avec ses villes. Refaire le parcours en zoomant sur l’Amazone pour vérifier les fleuves.
4. **Téléphone** — exécuter `npx playwright test tests/roundFrame.spec.js --workers=1` pour la géométrie du clavier. Sur un appareil réel, compléter par une ouverture du clavier et une rotation en paysage. Contrôler que la zone de saisie reste lisible et que le flou ne crée pas de bande au-dessus du clavier.

### Tablette et modes régionaux

- Vérifier l'accueil en 820 × 1100, 1100 × 820 et 1366 × 840. Les outils tiennent sur une ligne entre la signature et les réglages. Le sélecteur reste à gauche de Jouer. En dessous de 641 px, vérifier les outils en bas.
- Dans Classement puis Profil, parcourir jusqu'au dernier filtre au doigt, à la molette et avec les flèches du clavier. La sélection doit rester visible sans seconde rangée.
- Sur iPadOS, vérifier avec et sans barre de remplissage automatique que le voile s'estompe sous la saisie. Le test de viewport simule la réduction et le décalage de la zone visible.
- Dans France et États-Unis, comparer le fond à l'accueil et en partie. Sélectionner la Gironde et la Californie, puis valider. Vérifier les hachures avant la réponse, la lumière à Bordeaux et Sacramento après, le trait des fleuves et les frontières à deux niveaux de zoom. Refaire avec les animations réduites.
