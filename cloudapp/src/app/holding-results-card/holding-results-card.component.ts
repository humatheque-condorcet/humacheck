import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Holding } from '../models/holding';
import { MatRadioChange } from '@angular/material/radio';
import { Resource } from '../models/resource';


@Component({
  selector: 'app-holding-results-card',          
  templateUrl: './holding-results-card.component.html',
  styleUrls: ['./holding-results-card.component.scss']
})
export class HoldingResultsCardComponent {
  @Input() results: { holding: Holding; result: Resource | null; error: any | null }[] | null = null;
}
