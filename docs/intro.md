---
id: intro
title: Introduction
sidebar_position: 1
---

# Humacheck

**Humacheck** est une Cloud App pour **Alma** (Ex Libris), développée pour l'institution **Humathèque Condorcet** (`33CCP_INST`). Elle permet de contrôler la validité des **cotes** (852 `$h`) des holdings — leur format, leur cohérence avec la **localisation** (852 `$c`), et leur existence dans le référentiel **Plac** pour les lots et les corpus — et de corriger localisation et cote directement depuis Alma.

Cette section vous présente le projet, la façon de développer dessus, et la façon dont il est déployé sur Alma. La description fonctionnelle détaillée se trouve dans [Fonctionnel](./fonctionnel.md), et les détails d'implémentation dans [Technique](./technique.md).

## Qu'est-ce qu'une Cloud App ?

Une [Cloud App](https://developers.exlibrisgroup.com/cloudapps/) est une application web (Angular) qui s'exécute **à l'intérieur de l'interface Alma**. Elle apparaît dans le panneau des Cloud Apps, à droite de l'écran, et peut réagir au contexte courant de l'utilisateur (notice, exemplaire, holding affichés, résultats de recherche, etc.) via des services fournis par le SDK Ex Libris (`@exlibris/exl-cloudapp-angular-lib`).

Humacheck est déclarée pour les entités de type **HOLDING** (`manifest.json`) : elle s'active dès qu'une ou plusieurs holdings sont présentes dans la page Alma courante (liste de holdings d'une notice, éditeur de métadonnées d'une holding, etc.).

## Prérequis pour développer

- **Node.js** 18.19.1+ (ou 20.11.1+ / 22.0.0+)
- Un accès à un environnement **Alma sandbox** avec les Cloud Apps activées — Humacheck est configurée par défaut sur `campus-condorcet-psb.alma.exlibrisgroup.com` (institution `33CCP_INST`, voir `config.json`)
- Le CLI officiel Ex Libris, installé globalement :

```bash
npm install -g @exlibris/exl-cloudapp-cli
```

Ce paquet fournit la commande `eca`, qui encapsule Angular CLI et ajoute les commandes spécifiques aux Cloud Apps.

## Mettre en place le projet en local

```bash
git clone <URL_DU_DEPOT>
cd humacheck
eca init
```

`eca init` (re)génère la configuration locale (`config.json`) et vous demande l'URL complète de votre sandbox Alma (avec le code institution, ex. `https://.../institution/33CCP_INST`) ainsi que le port du serveur de développement (4200 par défaut).

Puis, pour lancer l'application en développement :

```bash
eca start
```

Cette commande installe les dépendances si nécessaire, compile l'application et ouvre un navigateur pointant vers votre environnement Alma sandbox, dans lequel Humacheck apparaît comme une Cloud App locale (à activer depuis le panneau Cloud Apps si ce n'est pas déjà fait). Pour la voir fonctionner, ouvrez un écran affichant une ou plusieurs holdings (liste de holdings d'une notice, ou éditeur de métadonnées sur une holding).

L'URL de l'API Plac interrogée par l'application se configure séparément, dans `cloudapp/src/app/environment.ts` (`placURL`) — actuellement l'environnement de préproduction `https://cc-plac-preprod.campus-condorcet.fr/api/v1`.

## Commandes `eca` utiles

| Commande | Rôle |
|---|---|
| `eca init` | Initialise ou reconfigure le répertoire courant (nouvelle app ou dépôt cloné) |
| `eca start` | Installe les dépendances, compile et lance le serveur de développement |
| `eca generate` | Encapsule `ng generate` pour créer composants, services, pipes, etc. |
| `eca extract-labels` | Extrait les libellés à traduire dans les fichiers `i18n/*.json` |
| `eca build` | Génère le build de production (dossier `build/`) |
| `eca test` | Compile et lance les tests (Karma/Jasmine) |
| `eca version` | Affiche la version du CLI installée |

## Workflow de développement recommandé

1. Développer et tester localement avec `eca start` contre une sandbox Alma.
2. Utiliser `eca generate` pour respecter la structure standard Angular du projet (voir [Technique](./technique.md)).
3. Vérifier le build de production avec `eca build` avant toute publication.
4. Mettre à jour `manifest.json` (version, description, icône...) si nécessaire.
5. Committer et pousser — **les Cloud Apps sont construites et installées directement depuis un dépôt GitHub**, il n'y a pas d'étape de build/publish séparée à exécuter manuellement côté Ex Libris. Le dépôt de référence de l'équipe est hébergé sur GitLab (`gitlab.huma-num.fr`, remote `origin`) et mirroré sur GitHub (`github.com/humatheque-condorcet/humacheck`, remote `github`) puisque c'est ce dernier que le Developer Network d'Ex Libris utilise pour construire et publier l'app : il faut donc penser à pousser sur les deux remotes.

## Déploiement / publication

Le déploiement d'une Cloud App suit le circuit officiel Ex Libris (voir [Publishing Cloud Apps](https://developers.exlibrisgroup.com/cloudapps/docs/publish/)) :

1. **Release GitHub** : créer une *release* taguée dans l'onglet *Releases* du dépôt GitHub. Une version encore en beta doit contenir le mot « Beta » dans le titre, le sous-titre ou la description du `manifest.json` (c'est actuellement le cas de Humacheck, dont la description se termine par « BETA »).
2. **Déclaration sur le Developer Network** : soumettre l'app via la section *My Apps*, en choisissant le type *Cloud App* et en renseignant l'URL du dépôt GitHub comme *homepage*. La description doit préciser les rôles Alma nécessaires pour l'utiliser.
3. **Revue manuelle Ex Libris** : l'équipe de revue peut recontacter les auteurs ; un scan de sécurité est réalisé sur le code et les dépendances tierces (`npm audit`) — toute vulnérabilité critique bloque la publication. Voir [Technique](./technique.md) pour la façon dont les dépendances vulnérables sont traitées dans ce projet (épinglage via `overrides` plutôt que montée de version majeure d'Angular, tant que le SDK Ex Libris impose des peer dependencies Angular 18).
4. **Publication** : une fois approuvée, l'app devient installable depuis le panneau Cloud Apps de toute institution concernée par `relevantForInst` dans `manifest.json` (ici uniquement `33CCP_INST`).
5. **Mises à jour** : un *webhook* GitHub (`https://api01.ext.exlibrisgroup.com/cloudapps/build`) peut être configuré sur le dépôt pour reconstruire automatiquement l'app à chaque push/release. Un tag suffixé `-beta` permet de tester une mise à jour auprès d'un public restreint avant diffusion générale.

Comme Humacheck cible une seule institution (`relevantForInst: ["33CCP_INST"]`), elle n'est de toute façon visible et installable que pour la Humathèque Condorcet, même une fois publiée sur le Developer Network.

## Pour aller plus loin

- [Getting Started (Ex Libris)](https://developers.exlibrisgroup.com/cloudapps/started/)
- [Command Line Interface (CLI)](https://developers.exlibrisgroup.com/cloudapps/docs/cli/)
- [Cloud Apps Manifest](https://developers.exlibrisgroup.com/cloudapps/docs/manifest/)
- [Publishing Cloud Apps](https://developers.exlibrisgroup.com/cloudapps/docs/publish/)
- [Cloud Apps API (Events, REST, Settings, Store...)](https://developers.exlibrisgroup.com/cloudapps/docs/)
