import { Component, OnDestroy, OnInit } from '@angular/core';
import { AlertService, CloudAppEventsService, EntityType, PageInfo, RestErrorResponse } from '@exlibris/exl-cloudapp-angular-lib';
import { BehaviorSubject, forkJoin, Observable, of, Subscription } from 'rxjs';
import { finalize, switchMap, map, catchError, take, tap  } from 'rxjs/operators';
import { FormGroup, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { analyzeCallNumber, isPlacCheckable } from '../utils/analyzeCallNumber';
import { extractRawSubfieldC, extractRawSubfieldH } from '../utils/extractSubfield';
import { Bib } from '../models/bib';
import { Holding } from '../models/holding';
import { Location } from '../models/location';
import { LOCATION_TYPES } from '../models/location-type';
import { Resource } from '../models/resource';
import { PlacService } from '../services/plac.service';
import { BibsService } from '../services/bibs.service';
import { HoldingsService } from '../services/holdings.service';

@Component({
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.scss']
})
export class MainComponent implements OnInit, OnDestroy {

  bib: Bib | null = null;
  foundResource: Resource | null = null;
  holdings: Holding[] = [];
  selectedHolding: Holding | null = null;


  /**
   * Subscription à l'événement de chargement de la page.
   * Sert à détecter et recharger les holdings.
   *
   * @type {Subscription}
   * @memberof MainComponent
   */
  pageLoad$!: Subscription;
  loading = false;
  
  form!: FormGroup;
  form_display: boolean = false;

  locations: Location[] = [];
  loadingLocations: boolean = true;

  /**
   * Sujet RxJS privé pour émettre les holdings mises à jour.
   *
   * @private
   * @type {BehaviorSubject<Holding[]>}
   * @memberof MainComponent
   */
  private holdingsSubject = new BehaviorSubject<Holding[]>([]);

  /**
   * Observable public des holdings, issu du BehaviorSubject privé.
   *
   * @type {Observable<Holding[]>}
   * @memberof MainComponent
   */
  holdings$ = this.holdingsSubject.asObservable();

  allHoldingsResults: { holding: Holding; result: Resource | null; error: any | null; skipped?: boolean }[] | null = null;

  constructor(
    private fb: FormBuilder,
    private eventsService: CloudAppEventsService,
    private alert: AlertService,
    private placService: PlacService,
    private bibsService: BibsService,
    private holdingsService: HoldingsService
  ) {
      this.clear();
  }

  /**
   * Initialisation du composant.
   *
   * Cette méthode est appelée automatiquement par Angular après la création du composant.
   * Elle effectue les opérations suivantes :
   * 1. Active le spinner de chargement (`loading = true`).
   * 2. Charge la liste des localisations ouvertes possibles via `loadLocations()`.
   * 3. S'abonne à l'événement de chargement de page (`onPageLoad`) pour détecter
   *    toutes les holdings présentes sur la page et les émettre via `holdingsSubject`.
   *
   * @memberof MainComponent
   * @returns {void}
   */
  ngOnInit() {
    // Démarrage du spinner de loading
    this.loading = true;

    // Préparer la liste des localisations possibles
    this.loadLocations();

    // Détection de toutes les holdings au chargement de la page
    this.pageLoad$ = this.eventsService.onPageLoad((pageInfo: PageInfo) => {
      this.loading = true;
      this.loadHoldingsFromPage().subscribe(holdings => {
        this.holdingsSubject.next(holdings); // émet la nouvelle liste
        this.loading = false;
        if (!holdings.length)  console.warn("Aucune holding valide détectée");
      });
    });
  }

  /**
   * Nettoyage lors de la destruction du composant.
   *
   * Cette méthode est appelée automatiquement par Angular lors de la destruction du composant.
   * Elle permet de se désabonner de l'abonnement à l'événement de chargement de page (`pageLoad$`)
   * afin d'éviter les fuites de mémoire.
   *
   * @memberof MainComponent
   * @returns {void}
   */
  ngOnDestroy(): void {
    this.pageLoad$.unsubscribe();
  }

  /**
   * Réinitialise l'état de l'interface principale.
   *
   * Cette méthode effectue les actions suivantes :
   *  1. Masque le formulaire de modification (`form_display = false`).
   *  2. Supprime la ressource trouvée (`foundResource = null`).
   *  3. Supprime la holding sélectionnée (`selectedHolding = null`).
   *  4. Réinitialise les résultats de vérification des holdings (`allHoldingsResults = null`).
   *
   * @memberof MainComponent
   * @returns {void}
   */
  clear() {
    this.form_display = false;
    this.foundResource = null;
    this.selectedHolding = null;
    this.allHoldingsResults = null;
  }

  /**
   * Positionne la holding sélectionnée et prépare l'interface pour son affichage.
   *
   * Cette méthode effectue les actions suivantes :
   *  1. Masque le formulaire de modification (`form_display = false`).
   *  2. Définit la holding sélectionnée (`selectedHolding`) sur l'objet transmis.
   *  3. Arrête l'état de chargement (`loading = false`).
   *  4. Réinitialise les résultats de vérification des holdings (`allHoldingsResults = null`).
   *
   * @param {Holding} holding La holding qui a été sélectionnée.
   * @memberof MainComponent
   * @returns {void}
   */
  holdingSelected(holding: Holding) {
    this.form_display = false;
    this.selectedHolding = holding;
    this.loading = false;
    this.allHoldingsResults = null;
  }

  /**
   * Prépare et affiche le formulaire de modification de la zone 852 d'une holding.
   *
   * Cette méthode effectue les actions suivantes :
   *  1. Réinitialise la variable `foundResource` à `null`.
   *  2. Active l'affichage du formulaire en positionnant `form_display` à `true`.
   *  3. Réinitialise les résultats de vérification des holdings (`allHoldingsResults`) à `null`.
   *
   * @param {any} value Valeur d'entrée, non utilisée dans la méthode mais conservée pour compatibilité.
   * @memberof MainComponent
   * @returns {void}
   */
  to_update_form(value: any){
    this.foundResource = null;
    this.form_display = true;
    this.allHoldingsResults = null;
  }

  /**
   * Met à jour la holding actuellement sélectionnée avec de nouvelles informations.
   *
   * Cette méthode effectue les opérations suivantes :
   *  1. Vérifie que l'objet `updatedInformation` est fourni ; sinon, affiche une erreur et interrompt le traitement.
   *  2. Met à jour le XML de la holding via `holdingsService.updateHoldingXml`, en injectant les nouvelles valeurs (localisation et cote).
   *  3. Active le spinner de chargement (`this.loading = true`).
   *  4. Appelle le service `holdingsService.updateHolding` pour envoyer la mise à jour à Alma.
   *  5. Une fois la mise à jour terminée (`finalize`), recharge la page principale et désactive le spinner.
   *  6. Recharge ensuite la liste des holdings via `loadHoldingsFromPage` et émet la nouvelle liste dans `holdingsSubject`.
   *  7. Affiche un message de succès si la mise à jour est réussie et réinitialise les variables via `clear`.
   *  8. En cas d'erreur réseau ou autre, affiche un message d'erreur et log l'erreur dans la console.
   *
   * @param {any} updatedInformation Objet contenant les informations modifiées de la holding (typiquement `location` et `call_number_value`).
   * @memberof MainComponent
   * @returns {void}
   */
  update(updatedInformation: any) {
    if (!updatedInformation) 
      return this.alert.error("Perte d'information avant l'update !! Prévenez l'administrateur en lui indiquant la holding que vous modifiez et la modification que vous vouliez faire");

    this.holdingsService.updateHoldingXml(this.selectedHolding!, updatedInformation);
    
    this.loading = true;

    this.holdingsService.updateHolding(this.selectedHolding!)
      .pipe(
        finalize(() => {
          this.eventsService.refreshPage().subscribe(
            () => this.alert.success('Page principale rechargée')
          );
          this.loading = false;
        }),
        switchMap(() => this.loadHoldingsFromPage()) // recharge la liste
      )
      .subscribe({
        next: holdings => {
          this.holdingsSubject.next(holdings); // émet la nouvelle liste
          this.alert.success('Holding mise à jour');
          this.clear();
        },
        error: (e: RestErrorResponse) => {
          this.alert.error('Impossible de mettre à jour la holding : ' + e.message, { autoClose: true, delay: 7000 } );
          console.error(e);
        }
      });
  }

  /**
   * Vérifie la validité d'une holding unique dans Plac.
   *
   * Cette méthode effectue les étapes suivantes :
   *  1. Vérifie que la holding n'est pas nulle ; sinon, affiche une erreur et quitte.
   *  2. Active le spinner (`this.loading = true`) et réinitialise `this.foundResource`.
   *  3. Vérifie le format de la cote avec `analyzeCallNumber`.
   *     - Si le format est invalide, arrête le processus et affiche une erreur.
   *  4. Si le type de cote détecté n'est ni un lot ni un corpus, affiche un message d'information
   *     et s'arrête : seuls les lots et les corpus sont vérifiés dans Plac pour le moment.
   *  5. Interroge `PlacService.get_by_code` avec le préfixe et la famille de la cote.
   *  6. À la réussite, affiche un message de succès et stocke le résultat dans `this.foundResource`.
   *  7. En cas d'échec de l'appel réseau, affiche un message d'erreur et log l'erreur.
   *  8. Le spinner est toujours désactivé après l'appel grâce à `finalize`.
   *
   * @param {Holding | null} holding La holding à vérifier.
   * @memberof MainComponent
   * @returns {void}
   */
  checkInPlac(holding: Holding | null) {
    if (!holding) {
      this.alert.error('Holding non transmise !', { autoClose: true, delay: 7000 });
      return;
    }

    this.loading = true;
    this.foundResource = null;

    // Vérification du format de la cote
    let extract;
    try {
      extract = analyzeCallNumber(holding.call_number_value);
    } catch (error: any) {
      this.loading = false;
      this.alert.error(error.message, { autoClose: true, delay: 7000 });
      return;
    }

    // Seuls les lots et les corpus sont vérifiés dans Plac pour le moment
    if (!isPlacCheckable(extract)) {
      this.loading = false;
      this.alert.info(`Les cotes de type "${extract.typeValue}" ne sont pas vérifiées dans Plac pour le moment.`, { autoClose: true, delay: 7000 });
      return;
    }

    this.placService.get_by_code(extract.mainPart, extract.family).pipe(
      finalize(() => this.loading = false),
      catchError((e: RestErrorResponse) => {
        const msg = e.status === 0
        ? `Impossible de se connecter au serveur Plac : contactez l'administrateur.`
        : `La valeur ${holding.call_number_value} utilise un code de lot/corpus invalide dans Plac !`;
        this.alert.error(
          msg,
          { autoClose: true, delay: 7000 }
        );
        console.error(e);
        return of(null); // pour que l'observable se complète correctement
      })
    ).subscribe(result => {
      if (result) {
        this.alert.success(`Le ${extract!.typeValue} ${extract!.mainPart} est valide dans Plac !`);
        this.foundResource = { ...result, type: extract!.typeValue };
      }
    });
  }


  /**
   * Vérifie la validité de toutes les holdings passées en paramètre dans Plac.
   *
   * Cette méthode fonctionne comme suit :
   *  1. Si le tableau de holdings est vide ou nul, affiche un message d'information et quitte.
   *  2. Active le spinner de chargement (`this.loading = true`).
   *  3. Pour chaque holding, appelle `checkHoldingInPlac` pour vérifier sa cote dans Plac.
   *  4. Utilise `forkJoin` pour attendre que toutes les vérifications soient terminées.
   *  5. Une fois terminé (`finalize`), désactive le spinner de chargement.
   *  6. Parcourt les résultats et affiche dans la console :
   *      - un message d'information pour chaque holding dont le type n'est pas vérifié dans Plac
   *        (tout ce qui n'est ni un lot ni un corpus),
   *      - un message de validation pour chaque holding valide,
   *      - un avertissement pour chaque holding invalide.
   *  7. Stocke les résultats dans `this.allHoldingsResults` pour affichage éventuel dans le template.
   *
   * @param {Holding[]} holdings Tableau des holdings à vérifier.
   * @memberof MainComponent
   * @returns {void}
   */
  checkAllHoldings(holdings: Holding[]) {
    if (!holdings || !holdings.length) {
      this.alert.info('Aucune holding à vérifier');
      return;
    }

    this.loading = true;

    forkJoin(
      holdings.map(h => this.checkHoldingInPlac(h))
    )
    .pipe(finalize(() => this.loading = false))
    .subscribe(results => {
        results.forEach(r => {
          if (r.skipped) {
            console.log(`Holding ${r.holding.call_number_value} : type non vérifié dans Plac`);
          } else if (r.result) {
            console.log(`Holding ${r.holding.call_number_value} valide dans Plac`);
          } else {
            console.warn(`Holding ${r.holding.call_number_value} invalide`, r.error);
            this.alert.error(
              `Holding ${r.holding.call_number_value} : ${r.error}`,
              { autoClose: true, delay: 7000 }
            );
          }
        });
        // Tu peux stocker les résultats pour l'affichage dans le template
        this.allHoldingsResults = results;
        // console.log(this.allHoldingsResults);
    });
  }

  /**
   * Vérifie la validité d'une holding dans Plac.
   *
   * Cette méthode prend une holding, extrait sa cote (852$h), 
   * tente de déterminer si elle correspond à un code de lot ou de corpus,
   * puis interroge le service Plac pour vérifier la validité.
   *
   * Seuls les lots et les corpus sont vérifiés dans Plac pour le moment : pour les autres
   * types de cotes reconnus (grand format, carte, brochure, tiré à part, média, microforme,
   * périodique...), la vérification est marquée comme `skipped` sans appel réseau.
   *
   * @private
   * @method checkHoldingInPlac
   * @memberof MainComponent
   * @param holding {Holding} La holding à vérifier.
   * @returns {Observable<{ holding: Holding, result: Resource | null, error: any | null, skipped?: boolean }>}
   *   Un Observable qui émet un objet contenant :
   *   - `holding` : la holding analysée
   *   - `result` : l'objet Resource retourné par Plac si valide, sinon `null`
   *   - `error` : `null` si pas d'erreur, ou un message / objet d'erreur si la vérification a échoué
   *   - `skipped` : `true` si le type de cote n'est pas vérifié dans Plac (ni lot, ni corpus)
   */
  private checkHoldingInPlac(holding: Holding): Observable<{ holding: Holding, result: Resource | null, error: any | null, skipped?: boolean }> {
    const value = holding.call_number_value;
    if (!value) return of({ holding, result: null, error: 'Valeur manquante' });

    let extract;
    try {
      extract = analyzeCallNumber(value);
    } catch {
      return of({ holding, result: null, error: 'Format invalide' });
    }

    // Seuls les lots et les corpus sont vérifiés dans Plac pour le moment
    if (!isPlacCheckable(extract)) {
      return of({ holding, result: null, error: null, skipped: true });
    }

    return this.placService.get_by_code(extract.mainPart, extract.family).pipe(
      map((res: Resource) => ({ holding, result: res, error: null })),
      catchError((err: any) => {
        let errorMessage: string;

        if (err.status === 0) {
          // Erreur réseau / serveur inaccessible
          errorMessage = 'Impossible de se connecter au serveur Plac';
        } else if (err.status) {
          // Autre erreur HTTP (404, 500, etc.)
          console.error(`Erreur Plac ${err.status}: ${err.message || 'inconnue'}`)
          errorMessage = `La valeur ${holding.call_number_value} utilise un code de lot/corpus invalide dans Plac !`
        } else {
          // Cas générique
          errorMessage = err.message || 'Erreur inconnue';
        }

        return of({ holding, result: null, error: errorMessage });
      })
    );
  }

  /**
   * Charge et enrichit la liste des holdings détectables sur la page courante.
   *
   * Cette méthode fonctionne comme suit :
   *  1. Récupère le snapshot actuel des entités via `eventsService.entities$` et s'arrête après la première émission (`take(1)`).
   *  2. Filtre les entités pour ne conserver que celles de type `HOLDING`.
   *  3. Pour chaque holding détectée :
   *      - Récupère les données détaillées via `holdingsService.getHolding`.
   *      - Extrait et assigne les valeurs des sous-champs MARC : 
   *          - `call_number_value` depuis le subfield `h`
   *          - `location` depuis le subfield `c`
   *      - Assigne le lien et le MMS ID à la holding.
   *      - Tente d'analyser la cote (`call_number_value`) avec `analyzeCallNumber` pour en extraire :
   *          - `call_number_prefix`
   *          - `call_number_type`
   *        Si l'analyse échoue, les valeurs sont initialisées à des chaînes vides.
   *      - Récupère le titre et l'auteur du bib associé via `bibsService.getBib`.
   *  4. Utilise `forkJoin` pour attendre que toutes les holdings soient enrichies avant de retourner le tableau final.
   *  5. Filtre les holdings `null` en sortie.
   *
   * @private
   * @method loadHoldingsFromPage
   * @memberof MainComponent
   * @returns {Observable<Holding[]>} Un Observable émettant la liste des holdings enrichies.
   */
  private loadHoldingsFromPage(): Observable<Holding[]> {
    return this.eventsService.entities$.pipe(
      take(1), // on prend juste le snapshot actuel et on arrête : la liste des holdings n'est plus censée bouger pour le moment.
      switchMap(entities => {
        // Je fais du résultat un tableau de holdings
        const holdingEntities = entities.filter(e => e.type === EntityType.HOLDING);

        if (holdingEntities.length === 0) {
          return of([]);
        }

        // Chacune de ces holdings va être enrichies.
        // forkJoin attend que tous les holdingObservables soient prêtes
        return forkJoin(
          // Chaque holding du tableau de holding déclenche le traitement d'enrichissement
          holdingEntities.map(entity =>
            this.holdingsService.getHolding(entity.link).pipe(
              switchMap(holding => {
                // la holding en cours va être remplacée par elle-même une fois enrichie
                if (!holding) return of(null);

                holding.call_number_value = extractRawSubfieldH(holding);
                holding.location = extractRawSubfieldC(holding);
                holding.link = entity.link;
                holding.mms_id = entity.link.split('/')[2];

                try {
                  const extract = analyzeCallNumber(holding.call_number_value);
                  holding.call_number_prefix = extract.mainPart;
                  holding.call_number_type = extract.typeValue;
                } catch {
                  holding.call_number_prefix = '';
                  holding.call_number_type = '';
                }

                return this.bibsService.getBib(holding.mms_id).pipe(
                  map(bib => {
                    holding.title = bib.title;
                    holding.author = bib.author;
                    return holding;
                  }),
                  catchError(() => of(holding))
                );
              }),
              catchError(() => of(null))
            )
          )
        );
      }),
      map(results => results.filter(h => h != null) as Holding[])
    );
  }

  /**
   * Charge la liste des localisations ouvertes depuis Alma et met à jour l'état du composant.
   *
   * Cette méthode :
   *  1. Positionne le flag `loadingLocations` à `true`.
   *  2. Appelle `bibsService.getLocations()` pour récupérer toutes les localisations.
   *  3. Filtre les localisations pour ne conserver que celles de type `'OPEN'` dont le code
   *     correspond à l'un des types de localisation connus (`LOCATION_TYPES` : monographies,
   *     grand format, cartes, boîtes, médias, microformes, périodiques).
   *  4. Transforme chaque localisation en objet contenant `code` et `name`.
   *  5. Met à jour la propriété `locations` du composant.
   *  6. Positionne `loadingLocations` à `false` une fois le chargement terminé.
   *  7. Active le contrôle de formulaire `location` si le formulaire est initialisé.
   *
   * Les erreurs lors de la requête sont loguées dans la console, et
   * le flag `loadingLocations` est réinitialisé à `false`.
   *
   * @private
   * @method loadLocations
   * @memberof MainComponent
   */
  private loadLocations() {
    this.loadingLocations = true;
    this.bibsService.getLocations().subscribe({
      next: res => {
        const knownSuffixes = LOCATION_TYPES.map(t => t.codeSuffix);
        this.locations = res.location
         .filter((loc: any) =>
            loc.type?.value === 'OPEN' &&
            loc.code &&
            knownSuffixes.some(suffix => loc.code.includes(suffix))
          )
        .map( (loc: Location) => ({ code: loc.code, name: loc.name }));
        this.loadingLocations = false;

        // Active le contrôle
        this.form?.get('location')?.enable();
      },
      error: err => {
        console.error('Erreur lors du chargement des locations', err);
        this.loadingLocations = false;
      }
    });
  }
}