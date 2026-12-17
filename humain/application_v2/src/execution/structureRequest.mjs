export function buildStructureRequest({programmeId,sourceStructureVersion,targetStructureVersion,approvedCandidateObjectIds=[],requestedChanges=[],changes=[]}){
 const valid=x=>typeof x==='string'&&x.trim().length>0;
 const source=sourceStructureVersion==='PROPOSEE'?0:/^STR-[0-9]{3,}$/.test(sourceStructureVersion)?Number(sourceStructureVersion.slice(4)):NaN;
 if(!valid(programmeId)||!Number.isSafeInteger(source)||source<0||(source===0&&sourceStructureVersion!=='PROPOSEE')||targetStructureVersion!=='STR-'+String(source+1).padStart(3,'0'))throw Error('Programme ou versions STR invalides');
 const seen=new Set(),proposals=new Set();
 for(const c of changes){
  if(!valid(c.object_id)||!['AJOUT','RETRAIT','MODIFIER_PARENT','REINTEGRATION'].includes(c.operation)||seen.has(c.object_id))throw Error('Opération invalide ou contradictoire');
  seen.add(c.object_id);
  if(['AJOUT','MODIFIER_PARENT','REINTEGRATION'].includes(c.operation)&&!valid(c.to_parent_object_id))throw Error('Parent cible obligatoire');
  if(c.operation==='MODIFIER_PARENT'&&(!valid(c.justification)||c.from_parent_object_id===c.to_parent_object_id))throw Error('Déplacement non justifié');
  for(const id of c.source_proposal_ids||[]){if(!valid(id)||proposals.has(id))throw Error('Proposition invalide ou dupliquée');proposals.add(id);}
 }
 if(new Set(approvedCandidateObjectIds).size!==approvedCandidateObjectIds.length||approvedCandidateObjectIds.some(id=>!valid(id)))throw Error('Candidats invalides');
 if(changes.length&&approvedCandidateObjectIds.some(id=>!changes.some(c=>c.operation==='AJOUT'&&c.object_id===id)))throw Error('Candidat sans AJOUT');
 if(source!==0&&!changes.length&&!approvedCandidateObjectIds.length&&!requestedChanges.length)throw Error('Aucun changement');
 return {action:'VALIDER_STRUCTURE',human_approval:true,programme_id:programmeId,source_structure_version:sourceStructureVersion,target_structure_version:targetStructureVersion,approved_candidate_object_ids:approvedCandidateObjectIds,requested_changes:requestedChanges,changes};
}
