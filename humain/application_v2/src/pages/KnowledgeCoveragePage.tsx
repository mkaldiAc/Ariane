import {useMemo,useState} from 'react';
import {Download} from 'lucide-react';
import {buildKnowledgeWorkbook} from '../execution/knowledgeExport.mjs';
import {summarizeKnowledge,type KnowledgeAnalysis,type KnowledgeStatus,type KnowledgeSummary} from '../execution/knowledgeCoverage.mjs';
import type {AttributeReferenceItem} from '../services/captureDataService';
import './KnowledgeCoveragePage.css';

const STATUS:Record<KnowledgeStatus,string>={
 DOCUMENTE:'Documenté',PARTIEL:'Partiel',INCONNU:'Inconnu',ABSENCE_ETABLIE:'Absence établie',
 HORS_PERIMETRE_DEMONTRE:'Hors périmètre démontré',CONTRADICTOIRE:'Divergences à examiner'
};
const ORDER:KnowledgeStatus[]=['DOCUMENTE','ABSENCE_ETABLIE','PARTIEL','CONTRADICTOIRE','INCONNU','HORS_PERIMETRE_DEMONTRE'];
const KIND:Record<string,string>={SIMPLE:'Simple',COMPLEMENTAIRE:'Complémentaire',CONDITIONNEL:'Conditionnel',VARIANTES_COEXISTANTES:'Variantes coexistantes'};
const fmt=(n:number)=>n.toLocaleString('fr-FR');
export const formatKnowledgeRate=(n:number|null)=>n===null?'—':n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %';
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function StateBar({summary}:{summary:KnowledgeSummary}){
 return <div className="ariane-knowledge-bar" aria-label={ORDER.map(s=>STATUS[s]+' : '+summary.counts[s]).join(' ; ')}>
  {ORDER.filter(s=>s!=='HORS_PERIMETRE_DEMONTRE').map(s=>summary.counts[s]>0&&<span key={s} className={'knowledge-'+s.toLowerCase()} style={{flex:summary.counts[s]}} title={STATUS[s]+' : '+fmt(summary.counts[s])}/>)}
 </div>;
}
export function KnowledgeCoveragePage({analysis,attributes,query}:{analysis:KnowledgeAnalysis;attributes:AttributeReferenceItem[];query:string}){
 const [exportError,setExportError]=useState<string|null>(null);
 const [domain,setDomain]=useState('');
 const [type,setType]=useState('');
 const [status,setStatus]=useState<KnowledgeStatus|''>('');
 const labels=useMemo(()=>new Map(attributes.map(a=>[a.attributeId,a.label])),[attributes]);
 const types=useMemo(()=>[...new Set(analysis.groups.flatMap(g=>g.rows.map(r=>r.objectType)))].sort(),[analysis]);
 const filtered=useMemo(()=>{
   const q=normalized(query.trim());
   return analysis.groups.filter(g=>!domain||g.group.domain===domain).map(g=>{
     const groupMatch=!q||normalized([g.group.id,g.group.label,...g.group.attributes,...g.group.attributes.map(a=>labels.get(a)||'')].join(' ')).includes(q);
     const rows=g.rows.filter(r=>(!type||r.objectType===type)&&(!status||r.status===status)&&(groupMatch||normalized(r.objectId+' '+r.objectLabel+' '+r.objectType).includes(q)));
     return {...g,rows,summary:summarizeKnowledge(rows),showEmpty:!type&&!status&&groupMatch&&g.rows.length===0};
   }).filter(g=>g.rows.length>0||g.showEmpty);
 },[analysis,domain,type,status,query,labels]);
 const exportKnowledge=()=>{
   setExportError(null);
   try{
     const bytes=buildKnowledgeWorkbook(analysis,attributes);
     const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
     const link=document.createElement('a');
     link.href=url;
     link.download='ARIANE_Referentiel_connaissance.xlsx';
     document.body.appendChild(link);
     link.click();link.remove();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch(e){setExportError(e instanceof Error?e.message:String(e));}
 };
 const all=analysis.summary;
 const filteredSummary=summarizeKnowledge(filtered.flatMap(g=>g.rows));
 const activeFilters=!!(domain||type||status||query.trim());
 return <div className="ariane-knowledge">
  <div className="ariane-knowledge-export">
    <div><strong>Référentiel de connaissance</strong><small>Export intégral : {attributes.length} attributs, {analysis.groups.length} groupes et {analysis.domains.length} domaines, indépendamment des filtres.</small></div>
    <button type="button" className="button button-action" onClick={exportKnowledge}><Download size={16}/>Exporter vers Excel (.xlsx)</button>
  </div>
  {exportError&&<p className="ariane-error" role="alert">Export impossible : {exportError}</p>}
  <p className="ariane-knowledge-intro">Lecture des constats de CURRENT, indépendante de la captation et de la validation métier. Une question est documentée lorsque ses dimensions sont renseignées, ou que son absence est explicitement établie. Les informations partielles et les divergences restent distinctes.</p>
  <div className="ariane-knowledge-kpis">
    <article><span>Couverture de la connaissance</span><strong>{formatKnowledgeRate(all.coverage)}</strong><small>{fmt(all.known)} / {fmt(all.denominator)} questions groupe-objet documentées ou absences établies</small><StateBar summary={all}/></article>
    <article><span>Groupes abordés</span><strong>{analysis.documentedGroups} / {analysis.representedGroups}</strong><small>Au moins une information par groupe · {formatKnowledgeRate(analysis.representedGroups?100*analysis.documentedGroups/analysis.representedGroups:null)}</small></article>
    <article><span>Questions abordées</span><strong>{formatKnowledgeRate(all.documentaryCoverage)}</strong><small>{fmt(all.documented)} / {fmt(all.denominator)} avec une preuve, même partielle ou divergente</small></article>
  </div>
  <div className="ariane-knowledge-legend">{ORDER.map(s=><div key={s}><i className={'knowledge-'+s.toLowerCase()}/><span>{STATUS[s]}</span><b>{fmt(all.counts[s])}</b></div>)}</div>
  <p className="ariane-knowledge-note">Périmètre : {analysis.groups.length} groupes du référentiel ; {analysis.groups.length-analysis.representedGroups} sans occurrence dans le périmètre courant (ce n’est pas une preuve d’absence physique). {fmt(all.counts.HORS_PERIMETRE_DEMONTRE)} occurrences hors périmètre démontré exclues du dénominateur. Chaque couple groupe-objet compte une fois ; les catégories à nombreux objets pèsent davantage. Hors repérage documentaire : {formatKnowledgeRate(analysis.withoutTraceability.coverage)} (diagnostic de pondération, pas un nouvel indicateur de complétude).</p>
  <section className="ariane-knowledge-section">
    <h3>Lecture par domaine</h3>
    <div className="ariane-table-wrap knowledge-table-scroll" tabIndex={0} role="region" aria-label="Couverture par domaine"><table className="ariane-table ariane-knowledge-table"><thead><tr><th>Domaine</th><th>Groupes abordés</th><th>Questions documentées / périmètre</th><th>Répartition</th><th>Couverture</th></tr></thead><tbody>
    {analysis.domains.map(d=><tr key={d.domain.id}><td><button className="knowledge-domain-link" type="button" onClick={()=>{setDomain(d.domain.id);setType('');setStatus('')}}>{d.domain.label}</button></td><td>{d.documentedGroups}/{d.representedGroups}</td><td>{fmt(d.summary.known)}/{fmt(d.summary.denominator)}</td><td><StateBar summary={d.summary}/></td><td><strong>{formatKnowledgeRate(d.summary.coverage)}</strong></td></tr>)}
    </tbody></table></div>
  </section>
  <section className="ariane-knowledge-section">
    <h3>Explorer les groupes et les objets</h3>
    <div className="ariane-knowledge-filters">
      <label>Domaine<select value={domain} onChange={e=>setDomain(e.target.value)}><option value="">Tous</option>{analysis.domains.map(d=><option key={d.domain.id} value={d.domain.id}>{d.domain.label}</option>)}</select></label>
      <label>Type patrimonial<select value={type} onChange={e=>setType(e.target.value)}><option value="">Tous</option>{types.map(t=><option key={t}>{t}</option>)}</select></label>
      <label>État de connaissance<select value={status} onChange={e=>setStatus(e.target.value as KnowledgeStatus|'')}><option value="">Tous</option>{ORDER.map(s=><option key={s} value={s}>{STATUS[s]}</option>)}</select></label>
      <button className="button" type="button" onClick={()=>{setDomain('');setType('');setStatus('')}}>Réinitialiser les filtres</button>
    </div>
    <p className="ariane-knowledge-note">{filtered.length} groupe(s) affiché(s){activeFilters?' · sous-périmètre filtré : '+formatKnowledgeRate(filteredSummary.coverage):''}. Déplier un groupe pour consulter ses attributs et l’état de chaque objet.</p>
    <div className="ariane-knowledge-groups">
      {filtered.map(g=><details key={g.group.id} className="ariane-knowledge-group"><summary><div><b>{g.group.label}</b><small>{g.group.id} · {KIND[g.group.kind]||g.group.kind} · {g.group.attributes.length} attribut(s) · {g.group.object_types.join(', ')}</small></div><div className="knowledge-group-metrics"><StateBar summary={g.summary}/><strong>{g.summary.denominator?formatKnowledgeRate(g.summary.coverage):'Non représenté / hors périmètre'}</strong><small>{g.summary.known}/{g.summary.denominator} documentées</small></div></summary>
        <div className="ariane-knowledge-group-content"><p>{g.group.rule}</p><p><b>Attributs :</b> {g.group.attributes.map(a=>labels.get(a)||a).join(' · ')}</p>
         {g.rows.length===0?<p>Pas d’objet du type concerné dans CURRENT.</p>:<div className="ariane-table-wrap knowledge-table-scroll" tabIndex={0} role="region" aria-label={'Détail des objets — '+g.group.label}><table className="ariane-table"><thead><tr><th>Objet</th><th>État</th><th>Attributs documentés</th><th>Autres dimensions</th><th>Interprétation</th></tr></thead><tbody>{g.rows.map(r=><tr key={r.objectId}><td><b>{r.objectLabel}</b><small>{r.objectType} · {r.objectId}</small></td><td><span className={'knowledge-status knowledge-'+r.status.toLowerCase()}>{STATUS[r.status]}</span></td><td>{r.filled.map(a=>labels.get(a)||a).join(' · ')||'—'}</td><td>{r.status==='ABSENCE_ETABLIE'?'Détails dépendants non attendus':r.status==='HORS_PERIMETRE_DEMONTRE'?'Hors périmètre ciblé':r.missing.map(a=>labels.get(a)||a).join(' · ')||'—'}</td><td>{r.reason}</td></tr>)}</tbody></table></div>}
        </div></details>)}
      {!filtered.length&&<p className="ariane-empty">Aucun groupe pour les filtres sélectionnés.</p>}
    </div>
  </section>
 </div>;
}
