import {Injectable,inject} from '@angular/core';
import {NavigationEnd,Router} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
@Injectable({providedIn:'root'})
export class AssessmentListStateService {
 trainerId='';gradeEmployeeId='';
 constructor(){inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event=>{
 if(!(event instanceof NavigationEnd))return;
 const path=event.urlAfterRedirects.split(/[?#]/)[0];
 const grading=path==='/app/training-assessments/grade'||path.startsWith('/app/training-assessments/grade/');
 const training=path==='/app/training-assessments'||path.startsWith('/app/training-assessments/learner/');
 if(!training)this.trainerId='';
 if(!grading)this.gradeEmployeeId='';
 });}
}
