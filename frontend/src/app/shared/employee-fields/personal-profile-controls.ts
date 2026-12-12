import { FormControl, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
export function validPersonalDate(control:AbstractControl):ValidationErrors|null {if(!control.value)return null;const value=String(control.value),date=new Date(value+'T12:00:00Z');return !/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value?{date:true}:null;}
export function validBirth(control:AbstractControl):ValidationErrors|null {if(validPersonalDate(control))return {date:true};const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return control.value&&control.value>today?{future:true}:null;}
export function personalProfileControls(){return {
 fullNameMy:new FormControl('',{nonNullable:true,validators:[Validators.maxLength(160)]}),
 title: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(60)]}),
 fullNameEnglish: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(160)]}),
 gender: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(30)]}),
 nationality: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(100)]}),
 ethnicity: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(100)]}),
 religion: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(100)]}),
 nationalId: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(13),Validators.pattern(/^$|^[0-9]{13}$/)]}),
 taxId: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(13),Validators.pattern(/^$|^[0-9]{13}$/)]}),
 maritalStatus: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(40)]}),
 domicile: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(1000)]}),
 motorcycleLicenseNumber: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(50)]}),
 motorcycleLicenseExpiry: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(10),validPersonalDate]}),
 carLicenseNumber: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(50)]}),
 carLicenseExpiry: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(10),validPersonalDate]}),
 medicalConditions: new FormControl('',{nonNullable:true,validators:[Validators.maxLength(2000)]}),
 childrenCount:new FormControl<number|null>(null,[Validators.min(0),Validators.max(100),Validators.pattern(/^\d+$/)])
};}
