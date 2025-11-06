import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Holding } from '../models/holding';
import { MatRadioChange } from '@angular/material/radio';


@Component({
  selector: 'app-holding-selector',          
  templateUrl: './holding-selector.component.html',
  styleUrls: ['./holding-selector.component.scss']
})
export class HoldingSelectorComponent {
  @Input() holdings: Holding[] = [];
  @Output() selected = new EventEmitter<Holding>();

  select(event: MatRadioChange) { this.selected.emit(event.value as Holding); }
}
