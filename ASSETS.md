# Assets — statut

## Intégrés (v1.1) — Kenney, CC0, via OpenGameArt
Téléchargés le 20 déc. 2026 (zips directs, tailles vérifiées) et copiés dans `assets/props/` :
- `gate.glb`, `cables.glb` — **Modular Space Kit** (Kenney), CC0, zip 6,7 Mo
  https://opengameart.org/content/modular-space-kit
- `crate-medium.glb`, `crate-small.glb`, `blaster-a.glb` — **Blaster Kit** (Kenney), CC0, zip 1,7 Mo
  https://opengameart.org/content/blaster-kit
- Viewmodels d'armes (tous les `blaster-*.glb` du kit copiés dans `props/blaster/`) :
  Pulsion = `blaster-d`, Éparseur = `blaster-o`, Plasma = `blaster-f` (choisis après mesure
  des bounding boxes : axe long en Z). Chargés en HTTP via `GLTFLoader` ; en `file://` ou en
  cas d'échec, l'arme procédurale détaillée (`buildProceduralGun`) prend le relais.
Fichiers de licence originaux conservés dans `assets/props/LICENSE-*.txt`.
Sources complètes non modifiées dans `assets/source/` (zip + extraction).

Chargement via `GLTFLoader` (`G.assetManifest` dans `js/game.js`), uniquement en HTTP local :
le `file://` bloque les fetch GLB. Échec de chargement = prop absent, jeu procédural intact.
Les GLB référencent `Textures/colormap.png` externe : les textures sont conservées dans le
sous-dossier de chaque pack (`props/modular/`, `props/blaster/`) — les deux atlas diffèrent,
ne pas les fusionner. Bounding boxes mesurées avant intégration (origines au sol) ; caisses avec collideur adapté.

## Non retenus
- **KayKit Skeletons** (CC0-1.0, GLB ~4,8 Mo/personnage) : squelettes humains, pas des aliens.
- **Alien Quaternius** via poly.pizza : téléchargement derrière captcha Turnstile — non contourné.
- **Kenney Space Station Kit** : page CC0 vérifiée, mais téléchargement direct 403 — non contourné.

## Procédural (toujours la base)
Textures pixelées canvas + géométrie low-poly dans `js/game.js` : murs, plancher, écrans,
ennemis, armes, projectiles. Le jeu reste 100 % jouable sans aucun GLB.

## Missions (Kenney Space Kit, CC0)

Dans `assets/props/missions/` (GLB, couleurs plates — sauf la caisse qui utilise `Textures/colormap.png`, partagée avec les packs blaster/modular) :

| Fichier | Utilisation |
|---|---|
| `crate-medium.glb` | Caisse à transporter (point A) |
| `desk_computer.glb` | Bornes de sabotage, console de défense |
| `rock_crystalsLargeA.glb` | Points d'échantillons |
| `hangar_smallA.glb` | Destination de l'escorte |
| `rover.glb` | Véhicule d'escorte (suit le joueur) |
| `turret_single.glb` | Tourelle de la zone défendue |

Source : Kenney Space Kit (https://kenney.nl/assets/space-kit), CC0.

## Audio

Sons Kenney CC0 (Sci-Fi Sounds, Impact Sounds, Interface Sounds) téléchargés depuis kenney.nl : lasers, impacts, explosions, pickups, clics, dash, **pas en béton, portes, moteur spatial en boucle, bruits de machine, champ de force, verre, confirmation/erreur** — `assets/audio/` (97 fichiers OGG, ~3,6 Mo). Chargés en HTTP local ; repli sur la synthèse WebAudio en `file://`. Ambiance procédurale : drone de fond + ventilation filtrée + grognements distants aléatoires.
