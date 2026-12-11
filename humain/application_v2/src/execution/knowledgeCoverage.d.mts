import type {PatrimonialObject,Observation,AttributeReferenceItem} from '../services/captureDataService';
export type KnowledgeStatus='DOCUMENTE'|'PARTIEL'|'INCONNU'|'ABSENCE_ETABLIE'|'HORS_PERIMETRE_DEMONTRE'|'CONTRADICTOIRE';
export interface KnowledgeGroup {id:string;domain:string;label:string;kind:string;attributes:string[];object_types:string[];rule:string;absence_evidence?:{attribute_id:string;value:boolean|number};scope?:{type:string;attribute_id:string;included:string[];excluded_patterns:string[]}}
export interface KnowledgeDomain {id:string;label:string}
export interface KnowledgeCatalog {version:string;purpose:string;canonical_attribute_count:number;group_count:number;domains:KnowledgeDomain[];groups:KnowledgeGroup[]}
export interface KnowledgeRow {objectId:string;objectType:string;objectLabel:string;status:KnowledgeStatus;filled:string[];missing:string[];reason:string}
export interface KnowledgeSummary {counts:Record<KnowledgeStatus,number>;denominator:number;known:number;documented:number;coverage:number|null;documentaryCoverage:number|null}
export interface KnowledgeGroupResult {group:KnowledgeGroup;rows:KnowledgeRow[];summary:KnowledgeSummary}
export interface KnowledgeDomainResult {domain:KnowledgeDomain;groupCount:number;representedGroups:number;documentedGroups:number;summary:KnowledgeSummary}
export interface KnowledgeAnalysis {groups:KnowledgeGroupResult[];domains:KnowledgeDomainResult[];summary:KnowledgeSummary;representedGroups:number;documentedGroups:number;traceability:KnowledgeSummary;withoutTraceability:KnowledgeSummary}
export function summarizeKnowledge(rows:KnowledgeRow[]):KnowledgeSummary;
export function calculateKnowledge(objects:PatrimonialObject[],observations:Observation[],attributes:AttributeReferenceItem[],catalog:KnowledgeCatalog):KnowledgeAnalysis;
