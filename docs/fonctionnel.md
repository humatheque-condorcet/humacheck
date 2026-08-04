---
id: fonctionnel
title: Fonctionnel
sidebar_position: 2
---

# Description fonctionnelle

## Objectif

Humacheck aide les catalogueurs de la Humathèque Condorcet à fiabiliser les holdings :

- **Vérifier le format** d'une cote (852 `$h`) par rapport à la nomenclature en vigueur (lots, corpus, grands formats, cartes, brochures, tirés à part, médias, microformes, périodiques, recueils statistiques D11, études de population D12).
- **Vérifier la cohérence** entre la cote et la localisation (852 `$c`) de la holding.
- **Vérifier l'existence** du lot ou du corpus dans le référentiel **Plac**, pour les cotes de type lot/corpus.
- **Corriger** localisation et cote directement, avec les mêmes contrôles appliqués en temps réel.

L'application ne modifie rien d'autre que les sous-champs `$c` et `$h` de la zone 852 de la holding sélectionnée.

## Activation et écrans concernés

Humacheck est déclarée pour les entités **HOLDING**. Elle s'active dès qu'une ou plusieurs holdings sont détectées sur la page Alma courante : liste de holdings d'une notice, résultats de recherche de holdings, ou éditeur de métadonnées ouvert sur une holding.

> **Restriction actuelle** : l'application ne fonctionne que pour les localisations **définitives** (pas les localisations temporaires/de transit). Si aucune holding n'est détectée, un écran d'accueil rappelle ces règles d'usage.

## Les types de cote reconnus

Le format attendu dépend du type de document. Le tableau suivant résume les motifs reconnus (voir aussi le référentiel `regex_cotes.md` du projet) :

| Type de cote | Exemple | Vérifié dans Plac ? |
|---|---|---|
| Lot | `E3a 380 EAO` | Oui |
| Corpus (C ou D) | `C 1AVICEa TRE`, `D BAUMAN POE` | Oui |
| Recueil statistique (D11) | `D11 318 ARG 2001` | Oui (comme un lot) |
| Étude de population (D12) | `D12 902 ASI DAV` | Oui (comme un lot) |
| Grand format | `G GF 1874` | Non |
| Carte | `G CARTO 265` | Non |
| Brochure | `B BR 1` | Non |
| Tiré à part | `H TAP 985` | Non |
| Média | `G MEDIA 85` | Non |
| Microforme | `F MICRO 596` | Non |
| Périodique | `P0345`, `F PERIO 32` | Non |

Les variantes d'« implantation automatique » (suffixe numérique généré par le système) et d'« implantation manuelle » (suffixe de 3 lettres) d'un même type sont reconnues indifféremment : Humacheck ne cherche pas à savoir comment la cote a été produite, seulement si elle est bien formée.

**Seuls les lots et les corpus (y compris D11/D12) sont vérifiés dans Plac** pour le moment : Plac n'expose pour l'instant que des référentiels de lots et de corpus. Les autres types de cote sont reconnus et validés dans leur format, mais aucun appel réseau n'est fait pour eux — l'interface l'indique explicitement plutôt que de laisser croire à une vérification silencieuse.

## Sélection d'une holding

Un premier écran liste, sous forme de boutons radio, toutes les holdings détectées sur la page (titre tronqué, auteur tronqué, cote). Une fois une holding choisie, trois actions sont disponibles :

- **Vérifier** — contrôle la cote de la holding sélectionnée dans Plac.
- **Vérifier tout dans Plac** — contrôle en une fois toutes les holdings de la page (uniquement possible quand aucune holding n'est sélectionnée individuellement).
- **Modifier** — ouvre le formulaire d'édition de la localisation et de la cote.

Le bouton **Liste des holdings** permet à tout moment de revenir à l'écran de sélection et de réinitialiser les résultats affichés.

## Vérification d'une holding dans Plac

Au clic sur **Vérifier** :

1. Le format de la cote est d'abord contrôlé. S'il est invalide, un message d'erreur explique que la cote n'est dans aucun format autorisé.
2. Si le type détecté n'est ni un lot ni un corpus, un message d'information indique que ce type de cote n'est pas vérifié dans Plac pour le moment — aucun appel réseau n'est effectué.
3. Sinon, Plac est interrogé sur le code (partie de la cote hors suffixe de désambiguïsation). Deux issues possibles :
   - **Succès** : une fiche récapitulative du lot/corpus s'affiche (code, intitulé, description, commentaire, nombre de titres, nombre d'exemplaires rattachés), avec un message de confirmation.
   - **Échec** : si Plac répond que le code n'existe pas, un message précise que le lot/corpus est invalide ; si Plac est injoignable, un message distinct invite à contacter l'administrateur plutôt que de laisser penser que la cote elle-même est en cause.

## Vérification de toutes les holdings de la page

Au clic sur **Vérifier tout dans Plac**, chaque holding de la page subit le même contrôle. Les résultats sont affichés sous forme de liste de cartes, une par holding, avec trois états possibles :

- **Valide dans Plac** (pouce levé) — la cote existe dans Plac et son intitulé y est affiché.
- **Invalide** (pouce baissé) — format incorrect, code inexistant dans Plac, ou Plac injoignable ; le motif est précisé.
- **Non vérifié dans Plac** (icône d'information) — le type de cote détecté (grand format, carte, brochure...) n'est pas de ceux vérifiés dans Plac ; le type est rappelé dans le message.

## Modification de la localisation et de la cote

Le formulaire de modification applique, en temps réel, les mêmes règles que la vérification, afin d'empêcher l'enregistrement d'une incohérence :

1. **Type de localisation** — un premier sélecteur propose les grandes familles de localisation utilisées par la Humathèque Condorcet : *Monographies (lots / corpus)*, *Grand format*, *Cartes*, *Boîtes (brochures / tirés à part)*, *Médias*, *Microformes*, *Périodiques*. Ce choix filtre la liste des localisations Alma proposées ensuite (seules les localisations ouvertes correspondant au type choisi apparaissent).
2. **Localisation (852 $c)** — liste déroulante des localisations Alma correspondant au type choisi (ex. `E-MONOGRAP`, `G-GFORMAT`...). Champ obligatoire, désactivé tant qu'aucun type de localisation n'est choisi.
3. **Cote (852 $h)** — champ texte libre, contrôlé à la saisie :
   - **Format** : la cote doit correspondre à l'un des types reconnus, sinon « Cote invalide : format non reconnu ».
   - **Cohérence avec la localisation** : la première lettre de la cote (A-H) doit correspondre au pôle de la localisation choisie (ex. une cote commençant par `E` doit aller avec une localisation `E-...`), sinon « incohérence entre la localisation et la cote ».
   - **Cohérence avec le type de localisation** : le type de cote détecté (lot, grand format, périodique...) doit correspondre au type de localisation sélectionné à l'étape 1, sinon un message dédié l'indique (ex. une cote de type « grand format » ne peut pas être enregistrée avec le type de localisation « Monographies »).
   - **Validité dans Plac** (pour les lots/corpus uniquement) : une vérification asynchrone interroge Plac pendant la saisie ; en cas de code inconnu ou de Plac injoignable, l'enregistrement est bloqué avec un message explicite.

Le bouton **Enregistrer** n'est actif que lorsque toutes ces règles sont respectées. La validation réécrit les sous-champs `$c` et `$h` de la zone 852 dans le XML de la holding puis envoie la mise à jour à Alma ; la page Alma et la liste des holdings sont ensuite rechargées, et un message de confirmation s'affiche.

Le bouton **Annuler** ferme le formulaire sans rien modifier.

## Consultation d'une holding

Lorsqu'une holding est sélectionnée sans que le formulaire d'édition soit ouvert, une fiche récapitulative affiche titre, auteur, code de localisation, cote et type de ressource détecté.

## Langue de l'interface

L'interface est actuellement entièrement en français ; l'infrastructure de traduction (`ngx-translate`) est en place dans le projet mais aucun libellé n'est encore externalisé dans les fichiers de langue (`i18n/en.json`, `i18n/es.json` ne contiennent qu'un exemple de démonstration).
