import {hasNetworkEvidence} from '../network/collectionEvidence';
export function currentCollectionGuide(id:string){
  if(hasNetworkEvidence(id))return 'sim30T';
  if(id==='P0'||/^V[13]\.\d+$/.test(id)||id==='V4.1')return 'sim30S';
  return ['V2.1','V2.2','V2.3','V4.2','V4.3','V4.6'].includes(id)?'sim30R':'sim30P';
}
export function collectionMaterialPath(key:string,target:string,file:string,guide=currentCollectionGuide(key.split('/')[1])){
  return 'simulacije/'+key+'/'+target+'/'+(guide==='sim30T'?'30T/':guide==='sim30S'?'30S/':guide==='sim30R'?'30R/':'')+file;
}
