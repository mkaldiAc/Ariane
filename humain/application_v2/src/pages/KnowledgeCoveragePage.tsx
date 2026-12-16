import {useMemo,useState} from 'react';
import {Download} from 'lucide-react';
import {buildKnowledgeWorkbook} from '../execution/knowledgeExport.mjs';
import {type KnowledgeAnalysis,type KnowledgeSummary} from '../execution/knowledgeCoverage.mjs';
import type {AttributeReferenceItem} from '../services/captureDataService';
import './KnowledgeCoveragePage.css';
export const formatKnowledgeRate=(n:number|null)=>n===null?'—':n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %';
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function StateBar({summary}:{summary:KnowledgeSummary}){return <div className="ariane-knowledge-bar" aria-label={summary.covered+' groupes couverts sur '+summary.total}><span className="knowledge-covered" style={{width:(summary.coverage??0)+'%'}}/></div>}
export function KnowledgeCoveragePage({analysis,attributes,query}:{analysis:KnowledgeAnalysis;attributes:AttributeReferenceItem[];query:string}){
 const [exportError,setExportError]=useState<string|null>(null);
 const [domain,setDomain]=useState('');
 const [status,setStatus]=useState('');
 const labels=useMemo(()=>new Map(attributes.map(a=>[a.attributeId,a.label])),[attributes]);
 const filtered=analysis.groups.filter(g=>(!domain||g.group.domain===domain)&&(!status||g.covered===(status==='covered'))&&normalized([g.group.label,g.group.id,...g.group.attributes,...g.group.attributes.map(a=>labels.get(a)||'')].join(' ')).includes(normalized(query.trim())));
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
 return <div className="ariane-knowledge">
 <div className="ariane-knowledge-export"><div><strong>Référentiel de connaissance</strong><small>Export intégral : {attributes.length} attributs, {all.total} groupes, indépendamment des filtres.</small></div><button type="button" className="button button-action" onClick={exportKnowledge}><Download size={16}/>Exporter vers Excel (.xlsx)</button></div>
 {exportError&&<p role="alert">{exportError}</p>}
 <p className="ariane-knowledge-intro">Un groupe est couvert dès qu’au moins un attribut est renseigné par une observation recevable de CURRENT. Chaque groupe compte une fois. Ce taux ne mesure pas l’exhaustivité des données par objet.</p>
 <div className="ariane-knowledge-kpis"><article><span>Couverture de la connaissance</span><strong>{formatKnowledgeRate(all.coverage)}</strong><StateBar summary={all}/></article><article><span>Groupes couverts</span><strong>{all.covered} / {all.total}</strong></article><article><span>Groupes non couverts</span><strong>{all.uncovered}</strong></article></div>
 <section className="ariane-knowledge-section"><h3>Lecture par domaine</h3><div className="ariane-table-wrap knowledge-table-scroll"><table className="ariane-table ariane-knowledge-table"><thead><tr><th>Domaine</th><th>Couverts</th><th>Non couverts</th><th>Répartition</th><th>Couverture</th></tr></thead><tbody>{analysis.domains.map(d=><tr key={d.domain.id}><td><button className="knowledge-domain-link" onClick={()=>{setDomain(d.domain.id);setStatus('')}}>{d.domain.label}</button></td><td>{d.summary.covered}/{d.summary.total}</td><td>{d.summary.uncovered}</td><td><StateBar summary={d.summary}/></td><td>{formatKnowledgeRate(d.summary.coverage)}</td></tr>)}</tbody></table></div></section>
 <section className="ariane-knowledge-section"><h3>Explorer les groupes</h3><div className="ariane-knowledge-filters"><label>Domaine<select value={domain} onChange={e=>setDomain(e.target.value)}><option value="">Tous</option>{analysis.domains.map(d=><option key={d.domain.id} value={d.domain.id}>{d.domain.label}</option>)}</select></label><label>État<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tous</option><option value="covered">Couvert</option><option value="uncovered">Non couvert</option></select></label><button className="button" onClick={()=>{setDomain('');setStatus('')}}>Réinitialiser les filtres</button></div><p className="ariane-knowledge-note">{filtered.length} groupes affichés</p><div className="ariane-knowledge-groups">{filtered.map(g=><details key={g.group.id} className="ariane-knowledge-group"><summary><div><b>{g.group.label}</b><small>{g.group.id} · {g.documented.length}/{g.group.attributes.length} attributs renseignés</small></div><span className={'knowledge-status '+(g.covered?'knowledge-covered':'knowledge-uncovered')}>{g.covered?'Couvert':'Non couvert'}</span></summary><div className="ariane-knowledge-group-content">{g.group.attributes.map(id=><p key={id}>{g.documented.includes(id)?'✓':'—'} {labels.get(id)||id}</p>)}</div></details>)}{!filtered.length&&<p>Aucun groupe pour les filtres sélectionnés.</p>}</div></section></div>;
}
