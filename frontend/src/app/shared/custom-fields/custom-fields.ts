export type CustomKind='text'|'textarea'|'number'|'date';
export interface CustomField {source:string;label:string;kind:CustomKind;required:boolean;min?:number;max?:number}
export function customFields(mappings:any[]):CustomField[]{const fields=new Map<string,CustomField>();for(const m of mappings){if(typeof m.source==='string'&&m.source.startsWith('custom:')&&m.custom)fields.set(m.source,{source:m.source,...m.custom});}return [...fields.values()];}
export function customError(field:CustomField,value:unknown):string {
 const text=String(value??'').trim();if(!text)return field.required?'กรุณากรอก'+field.label:'';
 if(text.length>2000)return field.label+' ต้องไม่เกิน 2,000 ตัวอักษร';
 if(field.kind==='number'&&!Number.isFinite(Number(text)))return 'กรุณากรอก'+field.label+'เป็นตัวเลข';
 if(field.kind==='number'&&field.min!==undefined&&Number(text)<field.min)return field.label+' ต้องไม่น้อยกว่า '+field.min;
 if(field.kind==='number'&&field.max!==undefined&&Number(text)>field.max)return field.label+' ต้องไม่เกิน '+field.max;
 if(field.kind==='date'){const d=new Date(text+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||isNaN(d.getTime())||d.toISOString().slice(0,10)!==text)return 'กรุณากรอก'+field.label+'ให้เป็นวันที่ที่ถูกต้อง';}
 return '';
}
export function customText(field:CustomField,value:unknown):string {const text=String(value??'').trim();return text&&field.kind==='date'?new Date(text+'T12:00:00Z').toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'long',year:'numeric'}):text;}
