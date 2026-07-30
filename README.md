# Humacheck App

## English Version

### Overview
Humacheck is an Ex Libris Cloud App (Angular) that validates and verifies the call numbers (852 `$h`) of holdings displayed in the current Alma page. It allows users to:

- Check that a holding's call number follows one of the known formats (lot, corpus, statistical collections D11, population studies D12, oversize (GF), maps, brochures, offprints (TAP), media, microforms, periodicals).
- Verify, for lots and corpus only, that the code actually exists in the Plac system (other call number types are recognized but not checked against Plac yet).
- Inspect the raw JSON returned by the API for a selected holding.
- Edit a holding's location and call number, with consistency checks between the two.

### Features

- Display the list of `HOLDING` entities present on the current Alma page.
- Extract and normalize MARC subfields `$h` (call number) and `$c` (location) from the holding XML.
- Recognize call number formats for all types described in `regex_cotes.md` (see `analyzeCallNumber.ts`), merging the "automatic" and "manual" implantation variants of a given type.
- Check validity in Plac via API — restricted to lots and corpus, since Plac only exposes `lots`/`corpora` endpoints for now.
- Check a single holding or all holdings on the page at once; results distinguish valid, invalid, and "not checked in Plac" (for types outside lot/corpus).
- Edit a holding's location and call number:
  - Pick a **location type** (monographs, oversize, maps, boxes for brochures/offprints, media, microforms, periodicals) to filter the list of Alma locations down to the relevant ones.
  - Synchronous validation of the call number format, of its consistency with the chosen location's initial letter (A–H), and of its consistency with the chosen location type.
  - Asynchronous validation against Plac (lots/corpus only).
- Display detailed information about valid holdings.
- Support for multilingual interface using ngx-translate.

### Installation

**You need the Cloud App Command Line Interface (CLI): see here on the [Developers Network](https://developers.exlibrisgroup.com/cloudapps/docs/cli/)**

1. Clone the repository:

```bash
git clone <your-repo-url>
cd humacheck
```

2. Install dependencies:

```bash
npm install
```

3. Run the development server:

```bash
eca start
```

Open your browser at `http://localhost:4200/`.

Plac's API URL is configured in `cloudapp/src/app/environment.ts` (`placURL`).

### Usage

1. Select a holding from the list.
2. Inspect the raw JSON if needed (`app-holding-info`).
3. Use the **Vérifier** button to check the selected holding's call number in Plac (lots/corpus only; other types show an info message instead).
4. Use the **Vérifier tout dans Plac** button to check every holding on the page at once.
5. Use the **Modifier** button to edit the holding's location and call number through the form (location type → location → call number, with live consistency checks).
6. Use the **Liste des holdings** button to go back to the list and reset the current selection/results.

### Architecture

- `MainComponent` – main UI and business logic: loads holdings and locations for the current page, drives single/bulk Plac checks, and holds the edit workflow.
- `HoldingSelectorComponent` – radio-button list to pick a holding from the page.
- `HoldingFormComponent` – edit form for a holding's location and call number (location type filter, synchronous/asynchronous validators).
- `HoldingInfoComponent` – raw JSON / summary display for the selected holding.
- `HoldingCheckCardComponent` – displays the Plac resource returned for a single check.
- `HoldingResultsCardComponent` – displays the results of a bulk Plac check (valid / invalid / not checked).
- `PlacService` – queries Plac's `lots`/`corpora` endpoints by code.
- `BibsService` – fetches bib records and Alma locations.
- `HoldingsService` – fetches/updates holdings and rewrites the 852 `$c`/`$h` subfields in the holding XML.
- `analyzeCallNumber` (`utils/analyzeCallNumber.ts`) – parses a cleaned call number against all known patterns and returns its `mainPart`, `typeValue` (display label) and `family` (`lot` | `corpus` | `other`, used to gate Plac checks).
- `models/location-type.ts` – maps Alma location code suffixes (e.g. `MONOGRAP`, `GFORMAT`...) to location types, and maps call number `typeValue`s to the location type they're expected to live in.
- Reactive streams using `RxJS` (`Observable`, `forkJoin`, `switchMap`, `catchError`).

### Code Highlights

- XML parsing and normalization for MARC subfields (`extractSubfield.ts`):

```ts
return node.textContent
  .replace(/\u00A0/g, " ")
  .replace(/\s+/g, " ")
  .trim();
```

- Call number recognition (excerpt — see `analyzeCallNumber.ts` and `regex_cotes.md` for the full list of patterns, one per call number type):

```ts
// lot - mono implantation
{ regex: /^([A-H][0-9][0-9a-z] [0-9]{3}) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'lot', typeValue: 'lot' },
// corpus C
{ regex: /^(C [1-3][A-Z]+[A-Za-z]) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'corpus', typeValue: 'corpus' },
```

- Only `lot` and `corpus` families trigger a Plac lookup — everything else is recognized but skipped:

```ts
export function isPlacCheckable(extract: ExtractResult): boolean {
  return PLAC_CHECKED_FAMILIES.includes(extract.family); // ['lot', 'corpus']
}
```

---

## Version Française

### Présentation
Humacheck est une Cloud App Ex Libris (Angular) destinée à valider et contrôler les cotes (852 `$h`) des holdings affichées dans la page Alma courante. Elle permet de :

- Vérifier que la cote d'un holding respecte l'un des formats connus (lot, corpus, recueils statistiques D11, études de population D12, grand format, cartes, brochures, tirés à part, médias, microformes, périodiques).
- Vérifier, pour les lots et les corpus uniquement, que le code existe réellement dans le système Plac (les autres types de cotes sont reconnus mais pas encore vérifiés dans Plac).
- Consulter le JSON brut retourné par l'API pour un holding sélectionné.
- Modifier la localisation et la cote d'un holding, avec un contrôle de cohérence entre les deux.

### Fonctionnalités

- Affichage de la liste des entités `HOLDING` présentes sur la page Alma courante.
- Extraction et normalisation des sous-champs MARC `$h` (cote) et `$c` (localisation) depuis le XML du holding.
- Reconnaissance des cotes pour tous les types décrits dans `regex_cotes.md` (voir `analyzeCallNumber.ts`), en fusionnant les variantes d'implantation "automatique" et "manuelle" d'un même type.
- Vérification de la validité dans Plac via l'API — limitée aux lots et aux corpus, Plac n'exposant pour l'instant que les endpoints `lots`/`corpora`.
- Vérification d'un holding précis ou de tous les holdings de la page en une fois ; les résultats distinguent valide, invalide et « non vérifié dans Plac » (pour les types hors lot/corpus).
- Modification de la localisation et de la cote d'un holding :
  - Choix d'un **type de localisation** (monographies, grand format, cartes, boîtes pour brochures/tirés à part, médias, microformes, périodiques) qui filtre la liste des localisations Alma proposées.
  - Contrôle synchrone du format de la cote, de sa cohérence avec la lettre initiale (A-H) de la localisation choisie, et de sa cohérence avec le type de localisation choisi.
  - Contrôle asynchrone dans Plac (lots/corpus uniquement).
- Affichage d'informations détaillées sur les holdings valides.
- Support multilingue via `ngx-translate`.

### Installation

**Vous devez avoir le Cloud App Command Line Interface (CLI): voir sur le [Developers Network](https://developers.exlibrisgroup.com/cloudapps/docs/cli/)**

1. Cloner le dépôt :

```bash
git clone <url-du-repo>
cd humacheck
```

2. Installer les dépendances :

```bash
npm install
```

3. Lancer le serveur de développement :

```bash
eca start
```

Ouvrez votre navigateur à l'adresse `http://localhost:4200/`.

L'URL de l'API Plac se configure dans `cloudapp/src/app/environment.ts` (`placURL`).

### Utilisation

1. Sélectionner un holding dans la liste.
2. Consulter le JSON brut si nécessaire (`app-holding-info`).
3. Cliquer sur **Vérifier** pour contrôler la cote du holding sélectionné dans Plac (lots/corpus uniquement ; pour les autres types, un message d'information s'affiche à la place).
4. Cliquer sur **Vérifier tout dans Plac** pour contrôler tous les holdings de la page en une fois.
5. Cliquer sur **Modifier** pour éditer la localisation et la cote via le formulaire (type de localisation → localisation → cote, avec contrôles de cohérence en direct).
6. Cliquer sur **Liste des holdings** pour revenir à la liste et réinitialiser la sélection/les résultats en cours.

### Architecture

- `MainComponent` – interface principale et logique métier : charge les holdings et les localisations de la page courante, pilote les vérifications Plac (unitaire/en masse) et le flux de modification.
- `HoldingSelectorComponent` – liste à bouton radio pour choisir un holding dans la page.
- `HoldingFormComponent` – formulaire de modification de la localisation et de la cote d'un holding (filtre par type de localisation, validateurs synchrones/asynchrones).
- `HoldingInfoComponent` – affichage du JSON brut / résumé du holding sélectionné.
- `HoldingCheckCardComponent` – affiche la ressource Plac retournée pour une vérification unitaire.
- `HoldingResultsCardComponent` – affiche les résultats d'une vérification en masse (valide / invalide / non vérifié).
- `PlacService` – interroge les endpoints `lots`/`corpora` de Plac par code.
- `BibsService` – récupère les notices bibliographiques et les localisations Alma.
- `HoldingsService` – récupère/met à jour les holdings et réécrit les sous-champs 852 `$c`/`$h` dans le XML du holding.
- `analyzeCallNumber` (`utils/analyzeCallNumber.ts`) – analyse une cote nettoyée par rapport à tous les motifs connus et retourne son `mainPart`, son `typeValue` (libellé affiché) et sa `family` (`lot` | `corpus` | `other`, utilisée pour restreindre les vérifications Plac).
- `models/location-type.ts` – fait correspondre les suffixes de code de localisation Alma (ex. `MONOGRAP`, `GFORMAT`...) à un type de localisation, et fait correspondre les `typeValue` de cote au type de localisation attendu.
- Streams réactifs avec `RxJS` (`Observable`, `forkJoin`, `switchMap`, `catchError`).

### Points techniques

- Parsing XML et normalisation des sous-champs MARC (`extractSubfield.ts`) :

```ts
return node.textContent
  .replace(/\u00A0/g, " ")
  .replace(/\s+/g, " ")
  .trim();
```

- Reconnaissance des cotes (extrait — voir `analyzeCallNumber.ts` et `regex_cotes.md` pour la liste complète des motifs, un par type de cote) :

```ts
// lot - implantation mono
{ regex: /^([A-H][0-9][0-9a-z] [0-9]{3}) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'lot', typeValue: 'lot' },
// corpus C
{ regex: /^(C [1-3][A-Z]+[A-Za-z]) (?:[0-9]{1,5}|[A-Z]{3})$/, family: 'corpus', typeValue: 'corpus' },
```

- Seules les familles `lot` et `corpus` déclenchent une interrogation de Plac — tout le reste est reconnu mais ignoré :

```ts
export function isPlacCheckable(extract: ExtractResult): boolean {
  return PLAC_CHECKED_FAMILIES.includes(extract.family); // ['lot', 'corpus']
}
```
