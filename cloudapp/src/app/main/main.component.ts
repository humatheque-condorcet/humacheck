import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatRadioChange } from '@angular/material/radio';
import { AlertService, CloudAppEventsService, EntityType, PageInfo, RestErrorResponse } from '@exlibris/exl-cloudapp-angular-lib';
import { TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, forkJoin, Observable, of, Subscription } from 'rxjs';
import { finalize, switchMap, map, catchError, take  } from 'rxjs/operators';
import { FormGroup, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { BibUtils } from '../utils/bib-utils';
import { Bib } from '../models/bib';
import { Holding } from '../models/holding';
import { Location } from '../models/location';
import { ExtractResult } from '../models/extract-result';
import { Resource } from '../models/resource';
import { ResourcesService } from '../utils/resources.service';

@Component({
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.scss']
})
export class MainComponent implements OnInit, OnDestroy {

  bib: Bib | null = null;
  foundResource: Resource | null = null;
  holdings: Holding[] = [];
  selectedHolding: Holding | null = null;

  pageLoad$!: Subscription;
  loading = false;
  
  form!: FormGroup;
  form_display: boolean = false;

  locations: Location[] = [];
  loadingLocations: boolean = true;

  private holdingsSubject = new BehaviorSubject<Holding[]>([]);
  holdings$ = this.holdingsSubject.asObservable();

  allHoldingsResults: { holding: Holding; result: Resource | null; error: any | null }[] | null = null;

  constructor(
    private fb: FormBuilder,
    private eventsService: CloudAppEventsService,
    private alert: AlertService,
    private translate: TranslateService,
    private resourcesService: ResourcesService,
    private bibUtils: BibUtils
  ) {
      this.clear();
  }

  ngOnInit() {
    // Détection de la langue utilisateur
    this.eventsService.getInitData().subscribe(data => {
      this.translate.use(data.lang);
    });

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

  ngOnDestroy(): void {
    this.pageLoad$.unsubscribe();
  }

  /**
   * Réinitialisation des variables
   */
  clear() {
    this.form_display = false;
    this.foundResource = null;
    this.selectedHolding = null;
    this.allHoldingsResults = null;
  }

  /**
   * Positionnement des variables lorsqu'une holding est choisie dans la liste des holdings
   */
  holdingSelected(holding: Holding) {
    this.form_display = false;
    this.selectedHolding = holding;
    this.loading = false;
    this.allHoldingsResults = null;
  }

  /**
   * Affichage du formulaire de modification de la 852 de la holding
   */
  to_update_form(value: any){
    this.foundResource = null;
    this.form_display = true;
    this.allHoldingsResults = null;
  }

  /**
   * Mise à jour de la holding en cours de modification
   * @param updatedInformation : un objet contenant la localisation et la cote modifiées
   */
  update(updatedInformation: any) {
    if (this.form.invalid) {
      this.alert.error("Formulaire invalide. Vérifiez la cote indiquée.", { autoClose: true, delay: 7000 });
      return;
    }

    if (!updatedInformation) 
      return this.alert.error("Perte d'information avant l'update !! Prévenez l'administrateur en lui indiquant la holding que vous modifiez et la modification que vous vouliez faire");

    this.updateHoldingXml(this.selectedHolding!, updatedInformation);
    
    this.loading = true;

    this.bibUtils.updateHolding(this.selectedHolding!)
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
   * Vérifie la cohérence des informations d'une seule holding dans Plac 
   */
  checkInPlac(holding: Holding | null) {
    const requestBody = holding
    if (!requestBody) return this.alert.error('Holding non transmise !', { autoClose: true, delay: 7000 } );
    this.loading = true
    this.foundResource = null

    try {  
      return this.resourcesService.get_by_code(holding.call_number_prefix, holding.call_number_type)
        .pipe(finalize(() => this.loading = false))
        .subscribe({
          next: (result: Resource) => {
            this.alert.success(`Le ${holding.call_number_type} ${holding.call_number_prefix} est valide dans Plac !`)
            this.foundResource = result
            this.foundResource.type = holding.call_number_type
          },
          error: (e: RestErrorResponse) => {
            this.alert.error(`La valeur ${holding.call_number_value} utilise un code de lot / corpus invalide dans Plac !`, { autoClose: true, delay: 7000 })
            console.error(e);
          }
        })
    } catch (error: any) {
      this.loading = false;
      this.alert.error(`Problème lors de la vérification dans Plac : ${error.message}`, { autoClose: true, delay: 7000 } );
      console.error(error);
    }
  }

  /**
   * Vérifie la cohérence des informations de toutes les holdings dans Plac 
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
          if (r.result) {
            console.log(`Holding ${r.holding.call_number_value} valide dans Plac`);
          } else {
            console.warn(`Holding ${r.holding.call_number_value} invalide`, r.error);
          }
        });
        // Tu peux stocker les résultats pour l'affichage dans le template
        this.allHoldingsResults = results;
        console.log(this.allHoldingsResults);
    });
  }


  /**
   * Gestion de la traduction des libellés
   * @param lang [string] : code de langue
   * @note inutilisé pour le moment
   */
  setLang(lang: string) {
    this.translate.use(lang);
  }

  /**
   * Vérifie la validité d'une holding dans Plac.
   *
   * Cette méthode prend une holding, extrait sa cote (852$h), 
   * tente de déterminer si elle correspond à un code de lot ou de corpus,
   * puis interroge le service Plac pour vérifier la validité.
   *
   * @param holding {Holding} La holding à vérifier.
   * @returns {Observable<{ holding: Holding, result: Resource | null, error: any | null }>} 
   *   Un Observable qui émet un objet contenant :
   *   - `holding` : la holding analysée
   *   - `result` : l'objet Resource retourné par Plac si valide, sinon `null`
   *   - `error` : `null` si pas d'erreur, ou un message / objet d'erreur si la vérification a échoué
   */
  private checkHoldingInPlac(holding: Holding): Observable<{ holding: Holding, result: Resource | null, error: any | null }> {
    const value = holding.call_number_value;
    if (!value) return of({ holding, result: null, error: 'Valeur manquante' });

    let extract;
    try {
      extract = this.bibUtils.analyzeCallNumber(value);
    } catch {
      return of({ holding, result: null, error: 'Format invalide' });
    }

    return this.resourcesService.get_by_code(extract.mainPart, extract.typeValue).pipe(
      map((res: Resource) => ({ holding, result: res, error: null })),
      catchError((err: any) => of({ holding, result: null, error: err }))
    );
  }

  /**
   * Charge la liste de toutes les holdings détectables dans la page courante.
   * @returns Observable<Holding[]>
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
            this.bibUtils.getHolding(entity.link).pipe(
              switchMap(holding => {
                // la holding en cours va être remplacée par elle-même une fois enrichie
                if (!holding) return of(null);

                holding.call_number_value = this.extractRawSubfieldH(holding);
                holding.location = this.extractRawSubfieldC(holding);
                holding.link = entity.link;
                holding.mms_id = entity.link.split('/')[2];

                try {
                  const extract = this.bibUtils.analyzeCallNumber(holding.call_number_value);
                  holding.call_number_prefix = extract.mainPart;
                  holding.call_number_type = extract.typeValue;
                } catch {
                  holding.call_number_prefix = '';
                  holding.call_number_type = '';
                }

                return this.bibUtils.getBib(holding.mms_id).pipe(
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
   * Extraire la valeur du sous-champ 852$h d'une holding
   */
  private extractRawSubfieldH(data: any): string {
    try {
      return this.extractSubfield(data, "h");
    } catch (e) {
      console.error(e);
      return "";
    }
  }

  /**
   * Extraire la valeur du sous-champ 852$c d'une holding
   */
  private extractRawSubfieldC(data: any): string {
    try {
      return this.extractSubfield(data, "c");
    } catch (e) {
      console.error(e);
      return "";
    }
  }

  /**
   * Lire la valeur du sous-champ 852$h d'une holding et en 
   * extraire aussi la valeur du lot (ou corpus) { fullValue, mainPart, typeValue }
   */
  private extractAndAnalyzeSubfieldH(data: any): ExtractResult {
    const cleaned = this.extractSubfield(data, "h");
    return this.bibUtils.analyzeCallNumber(cleaned);
  }

  /**
   * Extraire la valeur d'un sous-champ donné du XML contenu dans un subfield d'une 852 holding, 
   * nettoie les espaces et retourne la chaîne brute.
   * Lève une erreur si le subfield est absent.
   */
  private extractSubfield(data: any, code: string): string {
    const xml = data.anies?.[0];

    if (!xml) {
      console.error(`extractSubfield: aucun XML trouvé dans data.anies`);
      throw new Error(`Impossible d'extraire le subfield ${code} (XML absent)`);
    }

    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const node = doc.querySelector(`subfield[code="${code}"]`);

    if (!node?.textContent) {
      console.error(`extractSubfield: subfield ${code} absent dans le XML suivant : ${xml}`);
      throw new Error(`Impossible d'extraire le subfield ${code} dans le XML suivant : ${xml} (élément manquant)`);
    }

    return node.textContent
      .replace(/\u00A0/g, " ")  // remplace les espaces insécables
      .replace(/\s+/g, " ")     // réduit les espaces multiples
      .trim();
  }


  /**
   * Chargement des localisations ouvertes possibles dans Alma
   */ 
  private loadLocations() {
    this.loadingLocations = true;
    this.bibUtils.getLocations().subscribe({
      next: res => {
        this.locations = res.location
        .filter( (loc: any) => loc.type?.value === 'OPEN')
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

  /**
   * Mise à jour de la holding sélectionnée avant de demander à Alma de faire un update
   * @param holding : la holding sélectionnée
   * @param value : un objet contenant les valeurs éventuellement modifiée
   */
  private updateHoldingXml(holding: Holding, value: { location: string, call_number_value: string }) {
    if (!holding.anies || !holding.anies[0]) {
      console.error("Aucun XML dans holding.anies");
      return;
    }

    const xmlString = holding.anies[0];
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, "application/xml");

    // Récupère le datafield 852
    const datafield852 = doc.querySelector('datafield[tag="852"]');
    if (!datafield852) {
      console.error("Aucun datafield 852 trouvé");
      return;
    }

    // Met à jour ou crée le subfield c
    let subfieldC = datafield852.querySelector('subfield[code="c"]');
    if (!subfieldC) {
      subfieldC = doc.createElement('subfield');
      subfieldC.setAttribute('code', 'c');
      datafield852.appendChild(subfieldC);
    }
    subfieldC.textContent = value.location;

    // Met à jour ou crée le subfield h
    let subfieldH = datafield852.querySelector('subfield[code="h"]');
    if (!subfieldH) {
      subfieldH = doc.createElement('subfield');
      subfieldH.setAttribute('code', 'h');
      datafield852.appendChild(subfieldH);
    }
    subfieldH.textContent = value.call_number_value;

    // Sérialise de nouveau le XML
    const serializer = new XMLSerializer();
    holding.anies[0] = serializer.serializeToString(doc);
  }


  private tryParseJson(value: string ) {
    try {
      return JSON.parse(value);
    } catch (e) {
      console.error(e);
    }
    return undefined;
  }
}