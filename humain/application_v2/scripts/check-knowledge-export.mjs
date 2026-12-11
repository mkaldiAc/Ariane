import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rowsForKnowledge,buildKnowledgeWorkbook} from '../src/execution/knowledgeExport.mjs';
const catalog=JSON.parse(readFileSync(new URL('../src/referentiel/groupes-connaissance.json',import.meta.url),'utf8'));
const attributes=JSON.parse(readFileSync(new URL('../src/referentiel/attributs-patrimoniaux.json',import.meta.url),'utf8')).attributes;
const counts={DOCUMENTE:0,ABSENCE_ETABLIE:0,PARTIEL:0,INCONNU:0,CONTRADICTOIRE:0,HORS_PERIMETRE_DEMONTRE:0};
const analysis={groups:catalog.groups.map(group=>({group,summary:{counts,denominator:0,coverage:null}})),domains:catalog.domains.map(domain=>({domain}))};
const sheets=rowsForKnowledge(analysis,attributes);
assert.equal(sheets[0].rows.length,279);
assert.equal(new Set(sheets[0].rows.slice(1).map(r=>r[5])).size,278);
assert.equal(sheets[1].rows.length,160);
assert.equal(new Set(sheets[0].rows.slice(1).map(r=>r[0])).size,11);
const bytes=buildKnowledgeWorkbook(analysis,attributes);
const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
assert.equal(v.getUint32(0,true),0x04034b50);
assert.equal(v.getUint32(bytes.length-22,true),0x06054b50);
const decoder=new TextDecoder();
let pos=0,entries=new Map();
while(v.getUint32(pos,true)===0x04034b50){
 const size=v.getUint32(pos+18,true),len=v.getUint16(pos+26,true),extra=v.getUint16(pos+28,true);
 const name=decoder.decode(bytes.slice(pos+30,pos+30+len));
 const start=pos+30+len+extra;
 const body=bytes.slice(start,start+size);
 let crc=0xffffffff;
 for(const byte of body){crc^=byte;for(let j=0;j<8;j++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;}
 assert.equal((crc^0xffffffff)>>>0,v.getUint32(pos+14,true),'CRC '+name);
 entries.set(name,decoder.decode(body));pos=start+size;
}
assert.equal(entries.size,8);
assert.equal((entries.get('xl/worksheets/sheet1.xml').match(/<row r=/g)||[]).length,279);
assert.ok(entries.get('xl/worksheets/sheet1.xml').includes('autoFilter'));
assert.ok(entries.get('xl/worksheets/sheet1.xml').includes('state="frozen"'));
assert.ok(entries.get('xl/worksheets/sheet1.xml').includes('inlineStr'));
assert.throws(()=>rowsForKnowledge({...analysis,groups:analysis.groups.slice(1)},attributes),/incomplète/);
console.info('Export connaissance : partition exhaustive, structure XLSX, CRC, filtres et en-tête figé OK.');
