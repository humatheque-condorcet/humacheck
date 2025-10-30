# Humacheck App

## English Version

### Overview
Humacheck is an Angular application designed to validate and verify library holdings codes (lots or corpus codes) in the Ex Libris environment. It allows users to:

- Check that a holding’s code follows the correct format.
- Verify that the code exists and is valid in the Plac system.
- Inspect the raw JSON returned by the API for a selected holding.

### Features

- Display a list of entities from the Ex Libris environment.
- Extract and normalize `subfield h` from the holding XML.
- Validate codes against specific patterns for lots and corpus.
- Check validity in the Plac system via API.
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

### Usage

1. Select a holding from the list.
2. Inspect the raw JSON if needed.
3. Use the **Check** button to validate the code in Plac.
4. Use the **Clear** button to reset selections and results.

### Architecture

- `MainComponent` – main UI and business logic.
- `ResourcesService` – service to query Plac for code validation.
- `EntityExtended` – model extending `Entity` with additional fields such as `callNumber`.
- Reactive streams using `RxJS` (`Observable`, `forkJoin`, `switchMap`, `catchError`).

### Code Highlights

- XML parsing and normalization for `subfield h`:

```ts
const cleaned = node.textContent
  .replace(/\u00A0/g, " ")
  .replace(/\s+/g, " ")
  .trim();
```

- Code validation patterns for lots and corpus:

```ts
const pattern1 = /^([A-Z][0-9][A-Za-z0-9] [0-9]{3}) [A-Z0-9]{3}$/; // lots
const pattern2 = /^(C\s[123][A-Z0-9_\-]{0,7}[a-z]?|D\s[A-Z0-9_\-]{0,6}[a-z]?)\s[A-Z0-9]{1,3}$/; // corpus
```

---

## Version Française

### Présentation
Humacheck est une application Angular destinée à valider et contrôler les codes de holdings (lots ou corpus) dans l’environnement Ex Libris. Elle permet de :

- Vérifier que le code d’un holding respecte le format attendu.
- Vérifier que le code existe et est valide dans le système Plac.
- Consulter le JSON brut retourné par l’API pour un holding sélectionné.

### Fonctionnalités

- Affichage de la liste des entités depuis l’environnement Ex Libris.
- Extraction et normalisation du `subfield h` depuis le XML des holdings.
- Validation des codes selon des motifs spécifiques pour les lots et les corpus.
- Vérification de la validité dans Plac via l’API.
- Affichage d’informations détaillées sur les holdings valides.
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

Ouvrez votre navigateur à l’adresse `http://localhost:4200/`.

### Utilisation

1. Sélectionner un holding dans la liste.
2. Consulter le JSON brut si nécessaire.
3. Cliquer sur **Check** pour valider le code dans Plac.
4. Cliquer sur **Clear** pour réinitialiser les sélections et les résultats.

### Architecture

- `MainComponent` – interface principale et logique métier.
- `ResourcesService` – service pour interroger Plac et valider les codes.
- `EntityExtended` – modèle étendant `Entity` avec des champs supplémentaires comme `callNumber`.
- Streams réactifs avec `RxJS` (`Observable`, `forkJoin`, `switchMap`, `catchError`).

### Points techniques

- Parsing XML et normalisation du `subfield h` :

```ts
const cleaned = node.textContent
  .replace(/\u00A0/g, " ")
  .replace(/\s+/g, " ")
  .trim();
```

- Validation des codes pour lots et corpus :

```ts
const pattern1 = /^([A-Z][0-9][A-Za-z0-9] [0-9]{3}) [A-Z0-9]{3}$/; // lots
const pattern2 = /^(C\s[123][A-Z0-9_\-]{0,7}[a-z]?|D\s[A-Z0-9_\-]{0,6}[a-z]?)\s[A-Z0-9]{1,3}$/; // corpus
```