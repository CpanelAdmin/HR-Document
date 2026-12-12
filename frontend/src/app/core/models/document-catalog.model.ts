export interface DocumentCatalog {id:string;code:string;title:string;category:string;source:string;audience:string;workflow:string;required:boolean;active:boolean;templateId:string|null;version:number;createdAt?:string;updatedAt?:string;}
export const DOCUMENT_SOURCES=[{key:'hr',label:'HR'},{key:'applicant',label:'ผู้สมัคร'},{key:'government',label:'ราชการ'}];
export const DOCUMENT_WORKFLOWS=[{key:'print',label:'พิมพ์ → ลงนาม → รับกลับ'},{key:'upload',label:'แนบเข้าคลังโดยตรง'},{key:'leave',label:'บันทึกการลา → แนบใบลา'},{key:'tracking',label:'ข้อมูลและรายงานแรงงานต่างด้าว'}];
