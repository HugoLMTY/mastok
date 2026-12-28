<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-fr-dark.webp">
  <img src="docs/assets/banner-fr-light.webp" alt="mastok : trois fenêtres flottantes soulevées au-dessus d’une carte" width="100%">
</picture></p>

<p align="center">
  <a href="README.md">English</a> · <b>Français</b><br>
  <a href="#démarrer">Démarrer</a> · <a href="#propulsé-par-gestureos">GestureOS</a> · <a href="#chaque-composant-en-direct">Composants</a> · <a href="#documentation">Documentation</a> · <a href="#état-du-projet">État du projet</a>
</p>

Mastok est un ensemble de composants Vue 3 pour les applications qu'on manipule directement : des fenêtres sur une carte,
des menus autour d'une vue 3D, un écran d'accueil au mur, une vue qu'on lance vers l'écran d'à côté. Mastok dessine, et
[**GestureOS**](https://github.com/HugoLMTY/gesture-os) s'occupe des gestes.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.webp">
  <img src="docs/assets/hero-light.webp" alt="Une fenêtre glisse sur une carte, une maquette s’ouvre sous un curseur, une vue passe d’un écran à l’autre" width="100%">
</picture></p>
<p align="center"><sub>De vrais composants, sur les pages de la doc. Le pointeur suit un script et le second écran est simulé.</sub></p>

## Dix entrées, une même main

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/flow-fr-dark.webp">
  <img src="docs/assets/flow-fr-light.webp" alt="Cinq familles : fenêtres, menus, accueil, présence, transfert" width="100%">
</picture></p>

Cinquante et un composants dans dix entrées. Importez celle qu'il vous faut, les autres restent hors de votre bundle.
Elles partagent le même verre, les mêmes variables de thème et les mêmes textes en français et en anglais.

## Des fenêtres qui savent où se mettre

Déplacer, redimensionner, replier, épingler, estomper. Une fenêtre contourne ce qu'elle ne doit pas couvrir, s'y aimante,
et répond d'une petite secousse quand il n'y a plus de place. Deux fois Échap les replie toutes.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/windows-fr-dark.webp">
  <img src="docs/assets/windows-fr-light.webp" alt="Un score, un journal et des calques en fenêtres sur une carte" width="100%">
</picture></p>

→ [Fenêtres](docs/float.md)

## Des menus décrits par des données

Une seule description donne une barre, une colonne d'outils, un bandeau de réglages, des panneaux et des menus
contextuels. Sur un écran étroit, les panneaux deviennent une feuille en bas. Clavier compris.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/layout-fr-dark.webp">
  <img src="docs/assets/layout-fr-light.webp" alt="La maquette éclatée d’une maison avec sa barre, sa colonne d’outils et ses calques" width="100%">
</picture></p>

→ [Layout](docs/layout.md)

## Un accueil pour vos applications

Des pages de tuiles, des icônes d'applications, une vue d'ensemble pour tout ranger. Une application grandit depuis son
icône, puis y retourne. Ou laissez-les vivre côte à côte sur une page libre de fenêtres.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-fr-dark.webp">
  <img src="docs/assets/home-fr-light.webp" alt="Un écran d’accueil avec une horloge, la météo, un agenda, une lampe et huit applications" width="100%">
</picture></p>

→ [Accueil](docs/home.md) · [Pages](docs/pages.md) · [Applications](docs/apps.md) · [Espace](docs/space.md)

## Plusieurs personnes, plusieurs écrans

Des curseurs nommés, un message écrit au bout du pointeur, un point marqué pour tout le monde, quelqu'un à suivre. Et quand
l'autre écran est posé sur la table à côté, poussez la vue à travers le bord.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/presence-fr-dark.webp">
  <img src="docs/assets/presence-fr-light.webp" alt="Un tableau partagé avec trois curseurs nommés, dont un qui écrit" width="100%">
</picture></p>

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/handoff-fr-dark.webp">
  <img src="docs/assets/handoff-fr-light.webp" alt="Un programme de voyage passe d’un écran de bureau à une tablette" width="100%">
</picture></p>

→ [Présence](docs/presence.md) · [Transfert](docs/handoff.md) · [Post-it](docs/notes.md) · [Ponts entre comptes](docs/bridges.md)

## Les mains, et le moyen de s'en passer

Avec le suivi des mains de GestureOS, Mastok montre ce que font les mains : état, viseur, anneaux d'appui, courts
messages. Le glisser-déposer a son équivalent au clavier, une feuille « Déplacer vers… ». Les styles de survol répondent
aussi à un curseur gestuel qui vise à distance.

→ [Mains](docs/hands.md) · [Glisser-déposer](docs/drag.md)

## Propulsé par GestureOS

[**GestureOS**](https://github.com/HugoLMTY/gesture-os) (`gesture-os` sur npm) est le moteur de Mastok, une bibliothèque à
part entière, sans dépendance ni framework. Il ramène la souris, le doigt, le stylet, la manette ou la main nue aux mêmes
quelques gestes, et donne à chacun un seul destinataire : une fenêtre qu'on déplace ne se bat jamais avec la carte dessous.

| GestureOS décide | Mastok montre |
|---|---|
| Appui, appui long, appui long puis glissement | L'anneau qui se remplit, le menu qui s'ouvre |
| Où une fenêtre peut aller, ce qu'elle évite | La fenêtre, son aimantation et sa secousse |
| Ce que fait une main devant la caméra | Le viseur, l'état, les messages |
| Qui est là, et quel écran est à côté | Les curseurs, et la vue qui passe le bord |

Utilisez-le seul si vous dessinez votre propre interface, ou avec Mastok pour avoir aussi les composants.

## Chaque composant, en direct

**[hugolmty.github.io/mastok](https://hugolmty.github.io/mastok/)** : une page par composant, avec des démos à prendre en
main, leur code, et les props lues dans les sources.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/site-fr-dark.webp">
  <img src="docs/assets/site-fr-light.webp" alt="La page de MFloat dans la doc, avec la liste des composants à droite" width="100%">
</picture></p>

Pour la lancer chez vous :

```bash
git clone https://github.com/HugoLMTY/mastok.git
cd mastok && npm ci
cd site && npm ci
npm run dev
```

Ouvrez ensuite <http://localhost:5198>.

## Démarrer

Dans une application Vue 3 construite avec Vite :

```bash
npm install mastok@next gesture-os@next
```

```vue
<script setup lang="ts">
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'

providePanels({}) // the controller: where windows are, what they avoid
</script>

<template>
  <main style="position: relative; height: 100vh">
    <MFloat id="hello" title="Hello" side="r">Une fenêtre flottante.</MFloat>
  </main>
</template>
```

Les couleurs viennent de variables CSS aux noms de shadcn (`--card`, `--border`, `--primary`…).
[Premiers pas](docs/getting-started.md) en donne un jeu à copier, clair et sombre.

## État du projet

Version 0.6, en version candidate. Avant de plonger :

- **L'API bouge encore** avant la 1.0. Le [journal des versions](CHANGELOG.md) dit ce qui change.
- Mastok livre ses **sources `.vue` et `.ts`** : votre application les compile, il lui faut donc Vite ou un équivalent.
- Il demande **GestureOS 0.9**, candidate elle aussi, d'où `@next` sur les deux.
- Ce n'est pas un kit de formulaires : ni champs, ni tableaux, ni calendriers.
- La présence et le transfert dessinent ce que GestureOS leur dit. La connexion entre les écrans reste à fournir.
- La documentation technique est en anglais.

Les bugs connus, et comment les contourner, sont dans [TODO.md](TODO.md).

## Documentation

| | |
|---|---|
| [Premiers pas](docs/getting-started.md) | Installer, thème, première fenêtre, langue |
| [Bac à sable](https://gesture-os.com/docs/#/sandbox/panels~mastok) | Cochez les briques voulues et récupérez un projet de départ où chacune est dessinée par son composant mastok |
| [Fenêtres](docs/float.md) | MFloat, obstacles, Échap, poignée |
| [Layout](docs/layout.md) | Barre de menus, barre, colonne, bandeau, panneaux, feuille, menu contextuel, disposition arrangée par la personne |
| [Barre de menus et boutons de menu](docs/menus.md) | Une barre de menus de bureau, des boutons de menu dans la barre et la colonne, noms courts, le slot au bout d’une ligne |
| [Arranger la disposition](docs/arrange.md) | Glisser des éléments dans les zones, l’épingle d’une ligne de menu, dispositions nommées |
| [Densité compacte](docs/density.md) | Des menus, barres et tuiles plus serrés pour la souris |
| [Accueil](docs/home.md) | Tuiles, pages, vue d'ensemble |
| [Pages](docs/pages.md) | Pages qui glissent et leur barre de points |
| [Applications](docs/apps.md) | Scène, sélecteur, icônes |
| [Espace](docs/space.md) | Page libre de fenêtres d'applications |
| [Glisser-déposer](docs/drag.md) | Sources, cibles, « Déplacer vers… » |
| [Présence](docs/presence.md) | Curseurs, avatars, messages, points, suivi |
| [Transfert](docs/handoff.md) | Envoyer une vue, bords, appairage, placement |
| [Post-it](docs/notes.md) | Notes écrites ou dessinées, épinglées ou flottantes, envoyées d’un écran à l’autre |
| [Effets](docs/fx.md) | 24 façons de faire arriver et partir un élément, tirées au hasard |
| [Ponts](docs/bridges.md) | Relier l'écran d'un autre compte |
| [Mains](docs/hands.md) | État, aperçu, viseur, affichage |
| [Contribuer](CONTRIBUTING.md) | Tests, bac à sable, site de doc, versions |

## Fait avec

[Vue](https://vuejs.org), [GestureOS](https://github.com/HugoLMTY/gesture-os) et, au choix,
[anubis-ui](https://github.com/HugoLMTY/anubis-ui). Les icônes dessinées par les composants viennent de
[Lucide](https://lucide.dev) (licence ISC), dont quelques-unes de Feather (MIT) : [mentions](THIRD_PARTY_LICENSES.md).

## Licence

[MIT](LICENSE)
