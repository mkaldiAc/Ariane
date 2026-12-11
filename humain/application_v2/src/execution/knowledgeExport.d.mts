import type {KnowledgeAnalysis} from './knowledgeCoverage.mjs';
import type {AttributeReferenceItem} from '../services/captureDataService';
export function rowsForKnowledge(analysis:KnowledgeAnalysis,attributes:AttributeReferenceItem[]):{name:string;rows:(string|number)[][];widths:number[]}[];
export function buildKnowledgeWorkbook(analysis:KnowledgeAnalysis,attributes:AttributeReferenceItem[]):Uint8Array<ArrayBuffer>;
