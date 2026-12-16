function normalizeText(v){return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}

function usable(v){
  if(v===null||v===undefined)return false;
  if(typeof v==='number')return Number.isFinite(v);
  if(typeof v==='string')return !!v.trim()&&!/^(inconnu|non renseigne|non renseignee|non disponible|n a|na|sans objet|non applicable|non precise|non precisee|non communique|non communiquee|indetermine|indeterminee)$/.test(normalizeText(v))&&!/^[-—–?]+$/.test(v.trim());
  if(Array.isArray(v))return v.some(usable);
  if(typeof v==='object')return Object.values(v).some(usable);
  return typeof v==='boolean';
}

function typedValue(value,attr){
  if(!usable(value))return undefined;
  const type=normalizeText(attr.dataType||'');
  if(type==='booleen'){
    if(typeof value==='boolean')return value;
    if(typeof value==='string'){const v=normalizeText(value);if(v==='oui'||v==='true')return true;if(v==='non'||v==='false')return false}
    return undefined;
  }
  if(type.startsWith('nombre')){
    const num=typeof value==='number'?value:typeof value==='string'&&/^[+-]?\d+(?:[.,]\d+)?$/.test(value.trim())?Number(value.trim().replace(',','.')):NaN;
    if(!Number.isFinite(num)||(type==='nombre entier'&&!Number.isInteger(num))||(attr.attributeId.startsWith('nombre_')&&num<0))return undefined;
    return num;
  }
  return value;
}

export function summarizeKnowledge(groups){
 const total=groups.length,covered=groups.filter(g=>g.covered).length;
 return {total,covered,uncovered:total-covered,coverage:total?100*covered/total:null};
}
export function calculateKnowledge(objects,observations,attributes,catalog){
 const byObject=new Map(objects.map(o=>[o.object_id,o])),byAttr=new Map(attributes.map(a=>[a.attributeId,a])),filled=new Set();
 for(const obs of observations){
  const object=byObject.get(obs.object_id),attr=byAttr.get(obs.attribute_id);
  if(!object||!attr||!attr.objects.includes(object.object_type)||obs.programme_id!==object.programme_id||!obs.source_id||obs.structural_binding_status==='EN_ATTENTE_RATTACHEMENT_STRUCTUREL')continue;
  if(typedValue(obs.value_normalized,attr)!==undefined||typedValue(obs.value_raw,attr)!==undefined)filled.add(attr.attributeId);
 }
 const groups=catalog.groups.map(group=>{const documented=group.attributes.filter(id=>filled.has(id));return {group,documented,covered:documented.length>0}});
 return {groups,summary:summarizeKnowledge(groups),domains:catalog.domains.map(domain=>({domain,summary:summarizeKnowledge(groups.filter(g=>g.group.domain===domain.id))}))};
}
