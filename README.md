# VOIDDECK — Invasion pixel

FPS pixel-art dans un vaisseau infesté, Three.js (r158), HTML/JS sans dépendance externe au runtime.

**▶ Jouer en ligne : https://tijo95.github.io/voiddeck/**

> Projet **vibe codé entièrement** avec le modèle **Muse-Glimmer-1.5-30B** (`unsloth/Muse-Glimmer-1.5-30B-GGUF`).

Tous les assets sont **procéduraux** (textures canvas pixelées + géométrie low-poly) : le jeu fonctionne
même sans aucun fichier externe. Les props open source CC0 (Kenney : Modular Space Kit, Blaster Kit, Space Kit)
sont intégrés en option via HTTP local — voir `ASSETS.md`.

## Carte

Générée **procéduralement à chaque partie** : grille de 64 salles de 10 m (80×80, 4× la surface
de l'ancienne carte fixe). Un arbre couvrant ouvre les portes entre toutes les salles, plus des
portes de boucle — **connectivité garantie, aucune salle fermée**.

## Biomes et missions

**11 biomes** (cargo, réacteur, laboratoire, cryo, médecine, quarantaine, pont de commande, atelier,
serre, stockage, observatoire) : chaque biome change teintes, brouillard, lumières de zone et
ambiance particulaire (neige, braises, pollen, spores…). **Le biome et la mission changent à chaque vague.**

**6 types de missions** : transport de caisse A→B, purge d'une zone, collecte d'échantillons,
sabotage de bornes dans l'ordre, défense d'un terminal, escorte d'un rover jusqu'à un hangar.

## Ennemis

Aliens pixel-art « chibi » : têtes surdimensionnées, grands yeux noirs en amande, palettes vives
(scuttler vert pomme, spitter violet, brute rouge, drone cyan, charger magenta, la Reine).
Vagues infinies, boss tous les 6 cycles, draft d'améliorations, lampe torche, bruit propagé,
surchauffe de réacteur, traces de combat, cadavres persistants, codex du bestiaire.

## Lancer

Double-cliquer **`Lancer le jeu.bat`** (serveur local sur le port 8124, puis navigateur).
Le `file://` direct fonctionne aussi (tout est local).

## Jouer

| Clavier / souris | Manette Xbox (standard mapping) |
|---|---|
| W A S D — déplacer, souris — regarder | Stick gauche — déplacer, stick droit — regarder |
| Clic gauche — tirer, clic droit — visée | RT — tirer, LT — visée |
| Espace — sauter, Shift — sprint + dash | A — sauter, RB — dash |
| R — recharger, 1/2/3 ou Q — armes | X — recharger, Y — arme suivante, croix — arme |
| E — terminal / mission | B — terminal / mission |
| F — lampe torche | LB — lampe torche |
| P / Échap — pause, M — son | Menu/Start — pause |

Draft d'améliorations : flèches / stick + Entrée / bouton A.

Une manette n'apparaît qu'après un appui physique sur un bouton. Le son WebAudio ne se
débloque qu'après un clic clavier/souris (politique autoplay) ; en jeu 100 % manette,
cliquez une fois dans la fenêtre pour activer l'audio.

## Structure

- `index.html` — interface (menu, pause, HUD, minimap)
- `js/three-bundle.js` — Three.js + GLTFLoader + SkeletonUtils (esbuild, IIFE)
- `js/game.js` — tout le jeu (monde, ennemis, armes, vagues, manette)
- `build/` — source du bundle (ne pas lancer le jeu depuis là)

## Vérification

`window.__errs` collecte les erreurs ; `window.G` expose l'état et les fonctions de test
(`startGame`, `spawnEnemy`, `damageAll`, `player`, `enemies`).
