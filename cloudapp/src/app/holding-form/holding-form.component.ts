import { Component, Input, Output, EventEmitter } from '@angular/core';
import { FormGroup, FormControl, Validators, AbstractControl, FormBuilder } from '@angular/forms';
import { Holding } from '../models/holding';
import { BibUtils } from '../utils/bib-utils';
import { ResourcesService } from '../utils/resources.service';
import { catchError, map, of } from 'rxjs';

@Component({
  selector: 'app-holding-form',
  templateUrl: './holding-form.component.html',
  styleUrls: ['./holding-form.component.scss']
})
export class HoldingFormComponent {

  @Input({ required: true }) holding!: Holding; // holding à modifier
  @Input() locations: { code: string; name: string }[] = []; // pour la liste déroulante
  @Input() loadingLocations: boolean = true 

  @Output() formClosed = new EventEmitter<void>();
  @Output() holdingSaved = new EventEmitter<any>();

  form!: FormGroup;

  constructor(private resourcesService: ResourcesService, 
    private bibUtils: BibUtils,
    private fb: FormBuilder) {}

  ngOnInit() {

    this.form = this.fb.group({
      location: [this.holding.location || '', Validators.required],
      call_number_value: [this.holding.call_number_value || '', 
        [ Validators.required, this.callNumberValidator ],
        [ this.callNumberPlacValidator.bind(this) ]
      ]
    });

    // On force le contrôle sur le call_number à se faire si la localisation est changée
    // Car il faut s'assurer que la cohérence soit conservée.
    this.form.get('location')?.valueChanges.subscribe(() => {
      this.form.get('call_number_value')?.updateValueAndValidity();
    });
  }

  submit() {
    if (this.form.valid) {
      const updated = this.form.value;
      this.holdingSaved.emit(updated);
    }
  }

  cancel() {
    this.formClosed.emit();
  }

  /**
   * Contrôle sur le call number en synchrone
   */
  private callNumberValidator = (control: AbstractControl) => {
    const value = control.value;
    if (!value) return null;

    // Premier contrôle : format de la cote
    try {
      this.bibUtils.analyzeCallNumber(value);
    } catch (e) {
      return { invalidCallNumber: true };
    }

    // Deuxième contrôle : cohérence de la cote avec la localisation
    // On récupère le formulaire parent pour lire la localisation
    const parent = control.parent;
    if (!parent) return null; // pas de valeur dans le formulaire : on s'arrête

    const locationValue = parent.get('location')?.value?.toString().trim();
    if (!locationValue) return null;

    // Application de la règle de cohérence : si on a choisi une cote définitive
    const locationPrefixMatch = locationValue.match(/^([A-H])-./i); // capture la lettre initiale
    if (locationPrefixMatch) {
      const expectedPrefix = locationPrefixMatch[1].toUpperCase();
      const callNumberFirstLetter = value.charAt(0).toUpperCase();
      if (callNumberFirstLetter !== expectedPrefix) {
        return { callNumberLocationMismatch: true };
      }
    }

    return null; // aucune erreur trouvée
  };


  /**
   * Contrôle sur le call number en asynchrone, dans Plac
   */
  private callNumberPlacValidator = (control: AbstractControl) => {
    const value = control.value?.toString().trim();
    if (!value) return of(null);

    // On tente d'extraire le code (lot ou corpus)
    let extract;
    try {
      extract = this.bibUtils.analyzeCallNumber(value);
    } catch {
      // Si déjà invalide au niveau forme, inutile d'interroger Plac
      return of(null);
    }

    // Appel réseau → validateur asynchrone
    return this.resourcesService.get_by_code(extract.mainPart, extract.typeValue).pipe(
      map(() => null), // OK 
      catchError(() => of({ 
        callNumberInvalidInPlac: { 
          message: `Cote invalide dans Plac : `, 
          extract 
        } 
      }))  // Erreur
    );
  };
}
