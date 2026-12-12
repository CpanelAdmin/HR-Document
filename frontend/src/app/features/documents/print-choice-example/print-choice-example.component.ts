import {Component} from '@angular/core';import {FormsModule} from '@angular/forms';
@Component({standalone:true,imports:[FormsModule],templateUrl:'./print-choice-example.component.html',styleUrl:'./print-choice-example.component.css'})
export class PrintChoiceExampleComponent {
 records=[{number:'DOC-20261201-000128',date:'01/12/2569',effective:'01/12/2569',salary:'22,000.00',status:'รอรับกลับ',count:1},{number:'DOC-20260901-000042',date:'01/09/2569',effective:'01/09/2569',salary:'20,000.00',status:'จัดเก็บแล้ว',count:2}];
 selected=this.records[0].number;result:'same'|'new'|null=null;
 get record(){return this.records.find(r=>r.number===this.selected)!;}
 reset(){this.result=null;}
}
