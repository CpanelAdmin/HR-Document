import {Component,Input,Output,EventEmitter} from '@angular/core';
import {ForeignPositionsComponent} from '../foreign-positions/foreign-positions.component';
import {FormGroup,ReactiveFormsModule} from '@angular/forms';
@Component({selector:'app-foreign-employee-fields',standalone:true,imports:[ReactiveFormsModule,ForeignPositionsComponent],templateUrl:'./foreign-employee-fields.component.html',styleUrl:'./foreign-employee-fields.component.css'})
export class ForeignEmployeeFieldsComponent {@Input({required:true}) form!:FormGroup;@Input() busy=false;@Input() employeeId='';@Input() currentPosition='';@Input() canEditPositions=false;@Output() positionsSaved=new EventEmitter<string>();}
