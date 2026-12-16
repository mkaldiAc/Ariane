import type {PatrimonialObject,Observation,AttributeReferenceItem} from '../services/captureDataService';
export interface KnowledgeGroup {id:string;domain:string;label:string;attributes:string[];object_types:string[]}
export interface KnowledgeDomain {id:string;label:string}
export interface KnowledgeCatalog {version:string;purpose:string;canonical_attribute_count:number;group_count:number;domains:KnowledgeDomain[];groups:KnowledgeGroup[]}
export interface KnowledgeGroupResult {group:KnowledgeGroup;documented:string[];covered:boolean}
export interface KnowledgeSummary {total:number;covered:number;uncovered:number;coverage:number|null}
export interface KnowledgeAnalysis {groups:KnowledgeGroupResult[];domains:{domain:KnowledgeDomain;summary:KnowledgeSummary}[];summary:KnowledgeSummary}
export function summarizeKnowledge(groups:KnowledgeGroupResult[]):KnowledgeSummary;
export function calculateKnowledge(objects:PatrimonialObject[],observations:Observation[],attributes:AttributeReferenceItem[],catalog:KnowledgeCatalog):KnowledgeAnalysis;
