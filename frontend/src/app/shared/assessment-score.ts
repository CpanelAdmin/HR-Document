// Update both the model and the visible input, including pasted values.
export function limitAssessmentScore(value:number|null,maximum:number,input:HTMLInputElement,minimum=0,integer=false):number|null {
 if(value===null||!Number.isFinite(value))return null;
 const bounded=Math.min(maximum,Math.max(minimum,integer?Math.trunc(value):value));
 if(bounded!==value)input.value=String(bounded);
 return bounded;
}
