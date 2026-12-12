/** Click a column: ascending, descending, then the page's original order. */
export function nextTableSort<K extends string>(key:K,current:K|null,ascending:boolean):{key:K|null;ascending:boolean}{
 if(key!==current)return {key,ascending:true};
 if(ascending)return {key,ascending:false};
 return {key:null,ascending:true};
}
