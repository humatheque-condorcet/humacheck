import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatRadioChange } from '@angular/material/radio';
import { ExtractResult } from '../types/extract-result';
import { Resource } from '../types/resource';
import { ResourcesService } from './resources.service';
import { EntityExtended } from '../types/entity-extended';
import {
  AlertService,
  CloudAppEventsService,
  CloudAppRestService,
  Entity,
  HttpMethod,
  Request,
  RestErrorResponse
} from '@exlibris/exl-cloudapp-angular-lib';
import { TranslateService } from '@ngx-translate/core';
import { forkJoin, Observable, of } from 'rxjs';
import { finalize, switchMap, tap, map, catchError } from 'rxjs/operators';

@Component({
  selector: 'app-main',
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.scss']
})
export class MainComponent implements OnInit, OnDestroy {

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
    private resourcesService: ResourcesService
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
  }

  ngOnDestroy(): void {
  }

  entitySelected(event: MatRadioChange) {
    console.dir(event.value);
    const value = event.value as Entity;
    this.loading = true;
    this.restService.call<any>(value.link)
      .pipe(finalize(() => this.loading = false))
      .subscribe({
        next: result => { this.apiResult = result ; console.log(result) ;},
        error: error => this.alert.error('Failed to retrieve entity: ' + error.message)
      });
  }

  clear() {
    this.apiResult = null;
    this.foundResource = null;
    this.selectedEntity = null;
  }

  update(value: any) {
    const requestBody = this.tryParseJson(value)
    if (!requestBody) return this.alert.error('Failed to parse json');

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
          this.alert.error('Failed to update data: ' + e.message);
          console.error(e);
        }
      });
  }

  check(value: any) {
    const requestBody = this.tryParseJson(value)
    if (!requestBody) return this.alert.error('Failed to parse json');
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
            this.alert.error(`Le ${call_number.typeValue} ${call_number.mainPart} est invalide dans Plac !`)
            console.error(e);
          }
        })
    } catch (error: any) {
      this.loading = false;
      this.alert.error(`La cote est invalide : ${error.message}`);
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

  private extractRawSubfieldH(data: any): string {
    let mainPart: string | null = null;
    let typeValue: string | null = null;
    
    const xml = data.anies?.[0];

    if (!xml) {
      console.error("extractSubfieldH: aucun XML trouvé dans data.anies");
      throw new Error("Impossible d'extraire le subfield h (XML absent)");
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, "application/xml");

    const node = doc.querySelector('subfield[code="h"]');

    if (!node?.textContent) {
      console.error("extractSubfieldH: aucun subfield code='h' trouvé dans le XML", xml);
      return "Pas de cote trouvée"
    }

    // Normalisation de la chaîne
    const cleaned = node.textContent
      .replace(/\u00A0/g, " ")   // remplace les espaces insécables
      .replace(/\s+/g, " ")      // réduit les espaces multiples
      .trim();

    return cleaned;
  }

  private extractAndAnalyzeSubfieldH(data: any): ExtractResult {
    let mainPart: string | null = null;
    let typeValue: string | null = null;
    
    const xml = data.anies?.[0];

    if (!xml) {
      console.error("extractSubfieldH: aucun XML trouvé dans data.anies");
      throw new Error("Impossible d'extraire le subfield h (XML absent)");
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, "application/xml");

    const node = doc.querySelector('subfield[code="h"]');

    if (!node?.textContent) {
      console.error("extractSubfieldH: aucun subfield code='h' trouvé dans le XML", xml);
      throw new Error("Impossible d'extraire le subfield h (élément absent)");
    }

    // Normalisation de la chaîne
    const cleaned = node.textContent
      .replace(/\u00A0/g, " ")   // remplace les espaces insécables
      .replace(/\s+/g, " ")      // réduit les espaces multiples
      .trim();

    // Patterns avec capture pour retirer la partie finale
    const pattern1 = /^([A-Z][0-9][A-Za-z0-9] [0-9]{3}) [A-Z0-9]{3}$/ // Pour les lots
    const pattern2 = /^(C\s[123][A-Z0-9_\-]{0,7}[a-z]?|D\s[A-Z0-9_\-]{0,6}[a-z]?)\s[A-Z0-9]{1,3}$/ // Pour les corpus

    const match1 = cleaned.match(pattern1);
    const match2 = cleaned.match(pattern2);

    if (match1) {
      mainPart = match1[1]; // groupe capturant sans le suffixe final
      typeValue = "lot";
    } else if (match2) {
      // pour pattern2, on enlève le suffixe final via replace
      mainPart = cleaned.replace(/\s[A-Z0-9]{1,3}$/, '');
      typeValue = "corpus";
    } else {
      console.error(
        `extractSubfieldH: valeur extraite invalide pour subfield h -> "${cleaned}".`,
        {
          cleaned,
          originalXml: xml,
          expectedPatterns: [pattern1.toString(), pattern2.toString()]
        }
      );
      throw new Error(`La valeur '${cleaned}' n'est pas une forme de cote autorisée.`);
    }
    return { fullValue: cleaned, mainPart, typeValue };
  }
}