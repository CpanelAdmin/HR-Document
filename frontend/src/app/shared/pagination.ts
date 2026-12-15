export function pageCount(total:number,size:number):number{return Math.max(1,Math.ceil(total/size));}
export function pageItems<T>(rows:T[],page:number,size:number):T[]{return rows.slice((page-1)*size,page*size);}
