---
id: technique
title: Technique
sidebar_position: 3
---

# Détails techniques

## Stack

- **Angular 18.2.x** (`@angular/core`, `@angular/forms` réactifs, `@angular/router` en mode hash), **Angular Material** (`@angular/material`, `@angular/cdk`) pour l'UI.
- **RxJS 7.8** pour les flux de données (`Observable`, `BehaviorSubject`, `forkJoin`, `switchMap`, `catchError`...).
- **SDK Ex Libris Cloud Apps** : `@exlibris/exl-cloudapp-angular-lib`, `@exlibris/eca-components`, `@exlibris/exl-cloudapp-base` — fournissent `CloudAppEventsService`, `CloudAppRestService`, `AlertService`, `InitService`, `MaterialModule`, `AlertModule`, `CloudAppTranslateModule`.
- **ngx-translate** (`@ngx-translate/core`) — module chargé (`CloudAppTranslateModule.forRoot()`) mais non exploité dans les templates actuels (voir [Fonctionnel](./fonctionnel.md#langue-de-linterface)).
- TypeScript 5.5, Karma/Jasmine pour les tests unitaires (aucun test n'est encore écrit à ce jour).

## Arborescence

```
cloudapp/src/app/
├── app.module.ts, app-routing.module.ts, app.component.*
├── main/                     # écran principal, orchestre tout le reste
├── holding-selector/         # liste radio des holdings de la page
├── holding-form/             # formulaire d'édition localisation + cote
├── holding-info/             # fiche récapitulative d'une holding
├── holding-check-card/       # résultat d'une vérification Plac unitaire
├── holding-results-card/     # résultats d'une vérification Plac en masse
├── no-holdings/               # écran d'accueil quand rien n'est détecté
├── services/                 # PlacService, BibsService, HoldingsService
├── models/                   # Holding, Location, LocationType, ExtractResult, Resource, Bib, EntityExtended
├── utils/                    # analyzeCallNumber, extractSubfield
├── pipes/                    # capitalize, truncate
└── environment.ts            # placURL
```

## Composants

| Composant | Rôle |
|---|---|
| `MainComponent` | Composant racine de la page : charge holdings et localisations depuis Alma, pilote la sélection, les vérifications Plac (unitaire/en masse) et le flux d'édition. |
| `HoldingSelectorComponent` | Liste à bouton radio des holdings détectées, émet la holding choisie (`@Output() selected`). |
| `HoldingFormComponent` | Formulaire réactif (type de localisation, localisation, cote) avec validateurs synchrones et asynchrone ; émet `holdingSaved` / `formClosed`. |
| `HoldingInfoComponent` | Affichage en lecture seule des informations d'une holding. |
| `HoldingCheckCardComponent` | Affiche la ressource Plac (`Resource`) retournée par une vérification unitaire réussie. |
| `HoldingResultsCardComponent` | Affiche les résultats d'une vérification en masse : valide / invalide / non vérifié. |
| `NoHoldingsComponent` | Écran affiché quand aucune holding n'est détectée sur la page. |

## Modèles

- **`Holding`** — reflète une holding Alma enrichie : `mms_id`, `holding_id`, `anies` (XML brut MARC), `link`, `title`, `author`, `call_number_value`/`prefix`/`type` (dérivés de la cote), `location`.
- **`Location`** — `{ code, name }`, une localisation Alma.
- **`LocationType`** (`models/location-type.ts`) — union `'monographies' | 'grand_format' | 'cartes' | 'boites' | 'medias' | 'microformes' | 'periodiques'`. `LOCATION_TYPES` associe à chaque valeur un libellé et un `codeSuffix` (le sous-texte à retrouver dans le code Alma, ex. `MONOGRAP`, `GFORMAT`). Deux fonctions font le pont avec les cotes :
  - `locationTypeForCallNumberType(typeValue)` — type de localisation attendu pour un `typeValue` de cote (ex. `"lot"` → `monographies`).
  - `locationTypeForLocationCode(code)` — type de localisation déduit d'un code Alma (ex. `"E-MONOGRAP"` → `monographies`).
- **`ExtractResult`** (`models/extract-result.ts`) — résultat de l'analyse d'une cote : `fullValue`, `mainPart` (partie identifiante, sans le suffixe de désambiguïsation), `typeValue` (libellé affiché, ex. `"grand format"`), `family` (`'lot' | 'corpus' | 'other'`, voir plus bas).
- **`Resource`** — ressource Plac (lot/corpus) : `id`, `code`, `label`, `description`, `comments`, dates, `nb_titles`, `nb_items`, `type`.
- **`Bib`**, **`EntityExtended`** — respectivement une notice bibliographique et une extension de l'`Entity` du SDK Ex Libris.

## `analyzeCallNumber` — cœur de la reconnaissance des cotes

`utils/analyzeCallNumber.ts` confronte une cote nettoyée à une liste ordonnée de motifs (`CallNumberPattern[]`), un par type/sous-type de cote (lot, corpus C, corpus D, D11, D12, grand format, carte, brochure, tiré à part, média, microforme, périodique). Chaque motif fusionne les variantes d'implantation automatique et manuelle d'un même type. Le premier motif qui correspond détermine :

```ts
export function analyzeCallNumber(cleaned: string): ExtractResult {
  for (const { regex, family, typeValue } of PATTERNS) {
    const match = cleaned.match(regex);
    if (match) {
      return { fullValue: cleaned, mainPart: match[1], typeValue, family };
    }
  }
  throw new Error(`La valeur '${cleaned}' n'est pas une forme de cote autorisée.`);
}
```

`family` vaut `'lot'` ou `'corpus'` pour les types que Plac sait vérifier (y compris D11/D12, rattachés à `'lot'`), `'other'` sinon. La fonction `isPlacCheckable(extract)` centralise cette règle et est appelée à chaque point d'entrée qui pourrait déclencher un appel à Plac, pour ne jamais interroger l'API sur un type non supporté.

## Services

- **`PlacService.get_by_code(code, family)`** — `GET {placURL}/{lots|corpora}/code/{code}` ; `family` (`'lot'` ou `'corpus'`) détermine l'endpoint interrogé.
- **`BibsService`** — `getBib(mmsId)`, `updateBib(bib)` (notice bibliographique via `CloudAppRestService`) et `getLocations()` (`GET /conf/libraries/GED/locations`, toutes les localisations de la bibliothèque GED).
- **`HoldingsService`** — `getHolding(link)`, `updateHolding(holding)` (PUT du XML complet vers Alma) et `updateHoldingXml(holding, { location, call_number_value })`, qui réécrit in-memory les sous-champs `$c`/`$h` du `datafield` 852 dans `holding.anies[0]` via `DOMParser`/`XMLSerializer` avant l'envoi.

## Flux de données principal

1. `MainComponent.ngOnInit` s'abonne à `CloudAppEventsService.onPageLoad` et appelle `loadLocations()`.
2. `loadLocations()` récupère toutes les localisations Alma ouvertes (`type.value === 'OPEN'`) dont le code contient un des `codeSuffix` connus (`LOCATION_TYPES`), et alimente `locations` (partagé avec `HoldingFormComponent` via `@Input`).
3. `loadHoldingsFromPage()` filtre les entités de la page à celles de type `HOLDING`, récupère chaque holding (`HoldingsService.getHolding`), en extrait `$h`/`$c` (`extractRawSubfieldH`/`extractRawSubfieldC`), analyse la cote (`analyzeCallNumber`) pour dériver `call_number_prefix`/`call_number_type`, puis enrichit avec titre/auteur (`BibsService.getBib`). Le résultat alimente `holdings$`, consommé par `HoldingSelectorComponent`.
4. Une vérification Plac (`checkInPlac` / `checkHoldingInPlac`, unitaire ou en masse) ré-analyse la cote, court-circuite via `isPlacCheckable` si le type n'est pas vérifiable, sinon appelle `PlacService.get_by_code(extract.mainPart, extract.family)`.
5. Une édition (`HoldingFormComponent` → `holdingSaved` → `MainComponent.update`) appelle `HoldingsService.updateHoldingXml` puis `updateHolding`, recharge la page Alma (`eventsService.refreshPage()`) et la liste des holdings.

## Validation du formulaire d'édition

`HoldingFormComponent` construit un `FormGroup` à trois contrôles :

- `locationType` (obligatoire) — préinitialisé via `locationTypeForLocationCode(holding.location)`.
- `location` (obligatoire) — filtré par `filteredLocations()` selon `locationType` ; réinitialisé si la localisation courante ne correspond plus au type choisi.
- `call_number_value` (obligatoire), avec :
  - `callNumberValidator` (synchrone) — format (`analyzeCallNumber`), cohérence avec la première lettre de la localisation (`/^([A-H])-./i`), cohérence entre `locationTypeForCallNumberType(extract.typeValue)` et le `locationType` choisi.
  - `callNumberPlacValidator` (asynchrone) — court-circuité si le format est invalide ou si `isPlacCheckable` est faux ; sinon interroge `PlacService.get_by_code`.

## Configuration

- **`cloudapp/src/app/environment.ts`** — `placURL`, l'URL de base de l'API Plac (uniquement des informations non sensibles, comme rappelé en commentaire dans le fichier).
- **`manifest.json`** — déclaration Ex Libris : `id`, `entities: ["HOLDING"]`, `relevantForInst: ["33CCP_INST"]`, `contentSecurity.connectSrc` autorisant les appels vers l'API Plac (nécessaire car les Cloud Apps s'exécutent dans une iframe avec CSP stricte).
- **`config.json`** — configuration locale de développement générée par `eca init` (URL de la sandbox Alma, port du serveur de dev).

## Dépendances tierces et sécurité

Le SDK Ex Libris (`@exlibris/exl-cloudapp-angular-lib`) impose des peer dependencies Angular `^18.2.x` : une montée de version majeure d'Angular n'est donc pas envisageable sans que Ex Libris ne fasse évoluer son SDK en parallèle.

Les revues de sécurité Ex Libris lors de la publication exécutent `npm audit` et bloquent sur toute vulnérabilité critique. Les vulnérabilités rencontrées à ce jour se trouvaient uniquement dans des dépendances de *build* transitives (`tar`, `shell-quote`, `websocket-driver`, utilisées par `@angular/cli` et `webpack-dev-server`, jamais expédiées dans le bundle applicatif) : elles ont été corrigées en les épinglant à leurs versions patchées via le champ `overrides` de `package.json`, plutôt qu'en forçant une montée majeure de `@angular/cli` incompatible avec le SDK :

```json
"overrides": {
  "tar": "^7.5.22",
  "shell-quote": "^1.10.0",
  "websocket-driver": "^0.7.5"
}
```

## Dépôts et intégration continue

Le projet est versionné sur GitLab (`gitlab.huma-num.fr`, remote `origin`) et mirroré sur GitHub (`github.com/humatheque-condorcet/humacheck`, remote `github`), ce dernier étant la source utilisée par le Developer Network Ex Libris pour construire et publier l'app (voir [Introduction](./intro.md#déploiement--publication)). Il n'y a pas de pipeline CI dédié dans ce dépôt à ce jour : la vérification (`ng build`, `npm audit`) se fait manuellement avant publication.
