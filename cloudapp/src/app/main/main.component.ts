import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatRadioChange } from '@angular/material/radio';
import { AlertService, CloudAppEventsService, CloudAppRestService, Entity, EntityType, HttpMethod, PageInfo, Request, RestErrorResponse } from '@exlibris/exl-cloudapp-angular-lib';
import { TranslateService } from '@ngx-translate/core';
import { forkJoin, Observable, of, Subscription } from 'rxjs';
import { finalize, switchMap, tap, map, catchError } from 'rxjs/operators';
import { BibUtils } from '../utils/bib-utils';
import { Bib } from '../types/bib';
import { Holding } from '../types/holding';
import { ExtractResult } from '../types/extract-result';
import { Resource } from '../types/resource';
import { ResourcesService } from './resources.service';
import { EntityExtended } from '../types/entity-extended';

@Component({
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.scss']
})
export class MainComponent implements OnInit, OnDestroy {

  bib: Bib | null = null;
  holding: Holding | null = null;
  holdings: Holding[] = [];
  pageLoad$!: Subscription;

  loading = false;
  selectedEntity: Entity | null = null;
  foundResource: Resource | null = null;
  apiResult: any;

  entities$: Observable<Entity[]>;
  entityExtended$: Observable<EntityExtended[]>;

  constructor(
    private restService: CloudAppRestService,
    private eventsService: CloudAppEventsService,
    private alert: AlertService,
    private translate: TranslateService,
    private resourcesService: ResourcesService,
    private bibUtils: BibUtils
  ) {
    this.entities$ = this.eventsService.entities$.pipe(
      tap(() => this.clear())
    );
    this.entityExtended$ = this.entities$.pipe(
    switchMap(entities => {
      return forkJoin(
        entities.map(entity =>
          this.restService.call<any>(entity.link).pipe(
            map(apiResult => ({
              ...entity,
              callNumber: this.extractRawSubfieldH(apiResult)
            } as EntityExtended)),
            catchError(() => of({ ...entity, callNumber: null } as EntityExtended))
          )
        )
      );
    })
  );

  }

  ngOnInit() {
    // Détection de la langue utilisateur
    this.eventsService.getInitData().subscribe(data => {
      this.translate.use(data.lang);
    });

    this.loading = true;

    // Détection de toutes les holdings au chargement de la page
    this.pageLoad$ = this.eventsService.onPageLoad((pageInfo: PageInfo) => {
      const entities = (pageInfo.entities || []).filter(e => [EntityType.HOLDING].includes(e.type));
      if (entities.length === 0) {
        console.warn("Aucune holding détectée");
        this.holdings = [];
        this.holding = null;
        this.loading = false;
        return;
      }

      // Pour chaque holding trouvée, on essaye d'obtenir des informations
      // complémentaires
      const holdingObservables = entities.map(entity =>
        this.bibUtils.getHolding(entity.link).pipe(
          switchMap(holding => {
            if (!holding.holding_id) return of(null);

            // Le call number 
            holding.call_number_value = this.extractRawSubfieldH(holding); 

            // La localisation
            holding.location = this.extractRawSubfieldC(holding);

            // Le lien pour l'appel API vers la holding
            holding.link = entity.link;

            // Le MMS ID de rattachement de la holding
            holding.mms_id = entity.link.split('/')[2];
            
            try {
              // On essaye de décomposer le call number pour avoir le lot et l'index dans le lot
              const extract = this.analyzeCallNumber(holding.call_number_value)

              holding.call_number_prefix = extract.mainPart;
              holding.call_number_type= extract.typeValue;
            } catch (e) {
              console.error(e);
              holding.call_number_prefix = ""
              holding.call_number_type = ""
            } 

            // On retrouve le titre et l'auteur du titre de rattachement
            return this.bibUtils.getBib(holding.mms_id).pipe(
              map(bib => {
                holding.title = bib.title;
                holding.author = bib.author;
                return holding;
              })
            );
          }),
          catchError(err => {
            console.error(`Erreur pour ${entity.link}`, err);
            return of(null);
          })
        )
      );

      // forkJoin attend que toutes les requêtes async terminent
      forkJoin(holdingObservables).subscribe(results => {
        this.holdings = results.filter(h => h != null) as Holding[];
        this.loading = false;
        if (this.holdings.length === 0) {
          console.warn("Aucune holding valide détectée");
        } else {
          console.log("Holdings détectées :", this.holdings);
        }
      });
    });
  }


  ngOnDestroy(): void {
  }

  entitySelected(event: MatRadioChange) {
    this.holding = event.value as Holding;
    this.loading = false;
    this.apiResult = this.holding
  }

  clear() {
    this.apiResult = null;
    this.holding = null;
    this.foundResource = null;
    this.selectedEntity = null;
  }

  update(value: any) {
    const requestBody = this.tryParseJson(value)
    if (!requestBody) return this.alert.error('Failed to parse json', { autoClose: true } );

    this.loading = true;
    let request: Request = {
      url: this.selectedEntity!.link,
      method: HttpMethod.PUT,
      requestBody
    };
    this.restService.call(request)
      .pipe(finalize(() => this.loading = false))
      .subscribe({
        next: result => {
          this.apiResult = result;
          this.eventsService.refreshPage().subscribe(
            () => this.alert.success('Success!')
          );
        },
        error: (e: RestErrorResponse) => {
          this.alert.error('Failed to update data: ' + e.message, { autoClose: true } );
          console.error(e);
        }
      });
  }

  check(value: any) {
    console.log(value)
    const requestBody = this.tryParseJson(JSON.stringify(value))
    if (!requestBody) return this.alert.error('Failed to parse json', { autoClose: true } );
    this.loading = true
    this.foundResource = null

    try {  
      const call_number = this.extractAndAnalyzeSubfieldH(requestBody)
      return this.resourcesService.get_by_code(call_number.mainPart, call_number.typeValue)
        .pipe(finalize(() => this.loading = false))
        .subscribe({
          next: (result: Resource) => {
            this.alert.success(`Le ${call_number.typeValue} ${call_number.mainPart} est valide dans Plac !`)
            this.foundResource = result
            this.foundResource.type = call_number.typeValue
          },
          error: (e: RestErrorResponse) => {
            this.alert.error(`Le ${call_number.typeValue} ${call_number.mainPart} est invalide dans Plac !`, { autoClose: true })
            console.error(e);
          }
        })
    } catch (error: any) {
      this.loading = false;
      this.alert.error(`La cote est invalide : ${error.message}`, { autoClose: true } );
      console.error(error);
    }
  }

  setLang(lang: string) {
    this.translate.use(lang);
  }

  private tryParseJson(value: string ) {
    try {
      return JSON.parse(value);
    } catch (e) {
      console.error(e);
    }
    return undefined;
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
    return this.analyzeCallNumber(cleaned);
  }

  /**
   * Extraire la valeur d'un sous-champ donné du XML contenu dans un subfield d'une 852 holding, 
   * nettoie les espaces et retourne la chaîne brute.
   * Lève une erreur si le subfield est absent.
   * 
   * @param data Objet contenant le XML
   * @param code Code du subfield à extraire (ex: 'h', 'a', etc.)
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
      console.error(`extractSubfield: subfield ${code} absent dans le XML`);
      throw new Error(`Impossible d'extraire le subfield ${code} (élément manquant)`);
    }

    return node.textContent
      .replace(/\u00A0/g, " ")  // remplace les espaces insécables
      .replace(/\s+/g, " ")     // réduit les espaces multiples
      .trim();
  }


  /**
   * Analyser une cote déjà nettoyée pour en extraire un code de lot ou de corpus
   */
  private analyzeCallNumber(cleaned: string): ExtractResult {
    const pattern1 = /^([A-Z][0-9][A-Za-z0-9] [0-9]{3}) [A-Z0-9]{3}$/;             // lots
    const pattern2 = /^(C\s[123][A-Z0-9_\-]{0,7}[a-z]?|D\s[A-Z0-9_\-]{0,6}[a-z]?)\s[A-Z0-9]{1,3}$/; // corpus

    const match1 = cleaned.match(pattern1);
    const match2 = cleaned.match(pattern2);

    if (match1) {
      return {
        fullValue: cleaned,
        mainPart: match1[1],
        typeValue: "lot"
      };
    }

    if (match2) {
      return {
        fullValue: cleaned,
        mainPart: cleaned.replace(/\s[A-Z0-9]{1,3}$/, ''),
        typeValue: "corpus"
      };
    }

    throw new Error(`La valeur '${cleaned}' n'est pas une forme de cote autorisée.`);
  }
}