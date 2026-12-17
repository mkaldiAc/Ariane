import type {StructureChange} from './structureRules';
export function buildStructureRequest(input:{programmeId:string;sourceStructureVersion:string;targetStructureVersion:string;approvedCandidateObjectIds?:string[];requestedChanges?:string[];changes?:StructureChange[]}):object;
