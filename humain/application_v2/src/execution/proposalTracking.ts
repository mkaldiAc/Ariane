import type {StructureProposal,ProposalStatus,ProposalArbitrationDecision} from '../services/captureDataService';

const validStatuses=new Set<ProposalStatus>(['A_TRAITER','ECARTEE','TRAITEE']);
const fail=(id:string)=>{throw new Error('Suivi CURRENT incohérent pour '+id+' ; aucun statut réinitialisé.')};

export const mergeProposalTracking=(programmeId:string,documentary:StructureProposal[],
  current:{programme_id:string;proposals:StructureProposal[]}|null,captureIds:string[]):StructureProposal[]=>{
  const byId=new Map<string,StructureProposal>();
  const knownCaptures=new Set(captureIds);
  for(const p of documentary){
    if(p.programme_id!==programmeId||!p.proposal_id||!knownCaptures.has(p.capture_id)||byId.has(p.proposal_id))
      throw new Error('Identité de proposition documentaire invalide ou dupliquée : '+p.proposal_id);
    byId.set(p.proposal_id,{...p,resolution_status:'A_TRAITER',decision_history:[]});
  }
  if(current!==null){
    if(current.programme_id!==programmeId||!Array.isArray(current.proposals))
      throw new Error('Suivi CURRENT des propositions invalide ; aucun statut réinitialisé.');
    const seen=new Set<string>();
    for(const p of current.proposals){
      if(!p||p.programme_id!==programmeId||!p.proposal_id||!knownCaptures.has(p.capture_id)||seen.has(p.proposal_id)
        ||!validStatuses.has(p.resolution_status as ProposalStatus)||!Array.isArray(p.decision_history))
        throw new Error('Suivi CURRENT incohérent ; aucun statut réinitialisé.');
      seen.add(p.proposal_id);
      let status:ProposalStatus='A_TRAITER';
      for(const d of p.decision_history){
        if(!d||d.from_status!==status||!d.reason?.trim()||!d.decided_at||!Number.isFinite(Date.parse(d.decided_at)))
          fail(p.proposal_id);
        if(d.action==='ARBITRER_PROPOSITIONS'){
          if(!((status==='A_TRAITER'&&d.to_status==='ECARTEE')||(status==='ECARTEE'&&d.to_status==='A_TRAITER')))fail(p.proposal_id);
        }else if(d.action==='VALIDER_STRUCTURE'){
          if(status!=='A_TRAITER'||d.to_status!=='TRAITEE'||!d.structure_version)fail(p.proposal_id);
        }else fail(p.proposal_id);
        status=d.to_status;
      }
      if(status!==p.resolution_status)fail(p.proposal_id);
      const original=byId.get(p.proposal_id);
      if(original&&(original.capture_id!==p.capture_id||original.operation!==p.operation||
        (original.anomaly_id||null)!==(p.anomaly_id||null)||(original.object_id||null)!==(p.object_id||null)))
        fail(p.proposal_id);
      if(!original&&(!p.legacy||!p.anomaly_id||p.proposal_id!=='LEGACY_'+p.capture_id+'_'+p.anomaly_id))fail(p.proposal_id);
      byId.set(p.proposal_id,{...(original||p),resolution_status:p.resolution_status,decision_history:p.decision_history});
    }
  }
  return [...byId.values()].sort((a,b)=>a.capture_id.localeCompare(b.capture_id,'fr')||a.proposal_id.localeCompare(b.proposal_id,'fr'));
};

export const prepareProposalDecision=(p:StructureProposal,next:'A_TRAITER'|'ECARTEE',reason:string):ProposalArbitrationDecision|null=>{
  const original=p.resolution_status||'A_TRAITER';
  if(original===next)return null;
  if(original==='TRAITEE'||!reason.trim())throw new Error('Transition de proposition invalide');
  return {proposal_id:p.proposal_id,capture_id:p.capture_id,expected_status:original,resolution_status:next,reason:reason.trim()};
};

export const validateProposalDecisions=(decisions:ProposalArbitrationDecision[],humanApproved:boolean)=>{
  if(!humanApproved||!decisions.length)throw new Error('Confirmation humaine explicite obligatoire pour les arbitrages');
  if(new Set(decisions.map(d=>d.proposal_id)).size!==decisions.length)throw new Error('Décisions dupliquées');
  for(const d of decisions)if(!d.proposal_id||!d.capture_id||!d.reason.trim()
    ||!((d.expected_status==='A_TRAITER'&&d.resolution_status==='ECARTEE')||(d.expected_status==='ECARTEE'&&d.resolution_status==='A_TRAITER')))
    throw new Error('Transition de proposition invalide');
  // Whitelist only IDs/statuses/reasons: never include the documentary object or its source contents.
  return decisions.map(d=>({
    proposal_id:d.proposal_id,capture_id:d.capture_id,expected_status:d.expected_status,
    resolution_status:d.resolution_status,reason:d.reason,
    ...(d.related_proposal_id?{related_proposal_id:d.related_proposal_id}:{})
  }));
};
