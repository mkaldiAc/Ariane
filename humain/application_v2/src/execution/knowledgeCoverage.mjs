// Moteur analytique pur. Aucune écriture, aucun appel réseau, aucune sélection de valeur métier.
const states=["DOCUMENTE","PARTIEL","INCONNU","ABSENCE_ETABLIE","HORS_PERIMETRE_DEMONTRE","CONTRADICTOIRE"];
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

function makeEvidence(objects,observations,attributes){
  const byObject=new Map(objects.map(o=>[o.object_id,o]));
  const byAttr=new Map(attributes.map(a=>[a.attributeId,a]));
  const evidence=new Map();
  for(const obs of observations){
    const object=byObject.get(obs.object_id),attr=byAttr.get(obs.attribute_id);
    if(!object||!attr||!attr.objects.includes(object.object_type)||obs.programme_id!==object.programme_id||!obs.source_id||obs.structural_binding_status==='EN_ATTENTE_RATTACHEMENT_STRUCTUREL')continue;
    const normalized=typedValue(obs.value_normalized,attr);
    const value=normalized!==undefined?normalized:typedValue(obs.value_raw,attr);
    if(value===undefined)continue;
    // Compare scalar values only within compatible unit contexts. Text may be multi-valued or historical.
    const unit=normalized!==undefined?(obs.unit_normalized||attr.unit||''):(obs.unit_raw||attr.unit||'');
    const obj=evidence.get(object.object_id)||new Map();
    const list=obj.get(attr.attributeId)||[];
    list.push({value,unit,explicit:obs.identification_mode==='EXPLICITE'});
    obj.set(attr.attributeId,list);evidence.set(object.object_id,obj);
  }
  return evidence;
}

function scalarDivergence(records){
  const byUnit=new Map();
  for(const r of records||[]){
    if(typeof r.value!=='number'&&typeof r.value!=='boolean')continue;
    const key=typeof r.value==='boolean'?'boolean':'number|'+normalizeText(r.unit);
    const values=byUnit.get(key)||new Set();values.add(r.value);byUnit.set(key,values);
  }
  return [...byUnit.values()].some(s=>s.size>1);
}

function assessGroup(group,object,attrMap,evidence){
  const fields=group.attributes.filter(id=>attrMap.get(id)?.objects.includes(object.object_type));
  if(!fields.length)return null;
  const obs=evidence.get(object.object_id)||new Map();
  const filled=fields.filter(id=>obs.has(id));
  const missing=fields.filter(id=>!obs.has(id));
  const result={objectId:object.object_id,objectType:object.object_type,objectLabel:object.label||object.object_id,status:'INCONNU',filled,missing,reason:'Aucune valeur exploitable sur ce groupe.'};
  if(filled.some(id=>scalarDivergence(obs.get(id)))){
    return {...result,status:'CONTRADICTOIRE',reason:'Valeurs scalaires divergentes dans des unités comparables ; à examiner sans choisir une valeur de référence.'};
  }
  // Restriction du périmètre, pas affirmation d'une absence physique. Toute preuve directe prime.
  if(!filled.length&&group.scope?.type==='PIECE_SANITAIRE'){
    const kinds=obs.get(group.scope.attribute_id)||[];
    if(kinds.length&&kinds.every(r=>typeof r.value==='string'&&r.explicit&&group.scope.excluded_patterns.some(pattern=>new RegExp(pattern).test(normalizeText(r.value))))){
      return {...result,status:'HORS_PERIMETRE_DEMONTRE',reason:'Type de pièce documenté hors du périmètre ciblé bain/douche ; aucun constat direct contraire.'};
    }
  }
  if(group.absence_evidence){
    const {attribute_id:id,value}=group.absence_evidence;
    const records=obs.get(id)||[];
    if(fields.includes(id)&&records.length&&records.every(r=>r.value===value)&&records.some(r=>r.explicit)){
      const positiveDetail=filled.filter(f=>f!==id).some(f=>(obs.get(f)||[]).some(r=>r.value!==false&&r.value!==0));
      if(positiveDetail)return {...result,status:'CONTRADICTOIRE',reason:'Preuve explicite d’absence et caractéristiques documentées coexistantes ; arbitrage nécessaire.'};
      return {...result,status:'ABSENCE_ETABLIE',reason:'Absence explicitement documentée par '+id+' ; les détails dépendants ne sont pas attendus.'};
    }
  }
  if(fields.length===1&&filled.length===1){
    const id=fields[0],records=obs.get(id)||[];
    const absence=id.startsWith('presence_')?false:id.startsWith('nombre_')?0:undefined;
    if(absence!==undefined&&records.every(r=>r.value===absence)&&records.some(r=>r.explicit))
      return {...result,status:'ABSENCE_ETABLIE',reason:'Absence explicitement documentée pour '+id+'.'};
  }
  if(filled.length===fields.length)return {...result,status:'DOCUMENTE',reason:'Toutes les dimensions du groupe rattachables à ce type sont documentées ; pas de validation métier implicite.'};
  if(filled.length)return {...result,status:'PARTIEL',reason:group.kind==='VARIANTES_COEXISTANTES'?'Une ou plusieurs variantes sont documentées ; les autres restent inconnues.':'Certaines dimensions sont documentées ; les autres restent inconnues.'};
  return result;
}

export function summarizeKnowledge(rows){
  const counts=Object.fromEntries(states.map(s=>[s,0]));
  for(const row of rows)counts[row.status]++;
  const denominator=rows.length-counts.HORS_PERIMETRE_DEMONTRE;
  const known=counts.DOCUMENTE+counts.ABSENCE_ETABLIE;
  const documented=known+counts.PARTIEL+counts.CONTRADICTOIRE;
  return {counts,denominator,known,documented,coverage:denominator?100*known/denominator:null,documentaryCoverage:denominator?100*documented/denominator:null};
}

export function calculateKnowledge(objects,observations,attributes,catalog){
  const attrMap=new Map(attributes.map(a=>[a.attributeId,a]));
  const evidence=makeEvidence(objects,observations,attributes);
  const groups=catalog.groups.map(group=>{
    const rows=objects.map(object=>assessGroup(group,object,attrMap,evidence)).filter(Boolean);
    return {group,rows,summary:summarizeKnowledge(rows)};
  });
  const rows=groups.flatMap(g=>g.rows);
  const summary=summarizeKnowledge(rows);
  const domains=catalog.domains.map(domain=>{
    const groupResults=groups.filter(g=>g.group.domain===domain.id);
    return {domain,groupCount:groupResults.length,representedGroups:groupResults.filter(g=>g.summary.denominator>0).length,documentedGroups:groupResults.filter(g=>g.summary.documented>0).length,summary:summarizeKnowledge(groupResults.flatMap(g=>g.rows))};
  });
  return {groups,domains,summary,representedGroups:groups.filter(g=>g.summary.denominator>0).length,documentedGroups:groups.filter(g=>g.summary.documented>0).length,traceability:groups.find(g=>g.group.id==='ID_SOURCE')?.summary||summarizeKnowledge([]),withoutTraceability:summarizeKnowledge(groups.filter(g=>g.group.id!=='ID_SOURCE').flatMap(g=>g.rows))};
}
