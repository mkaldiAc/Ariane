// Export XLSX local, sans dépendance, sans écriture Git et sans valeurs sources.
function xmlText(v){
 return String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}

function columnName(n){let out='';for(n++;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out}

function sheetXml(sheet){
 const cols=sheet.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
 const last=columnName(sheet.widths.length-1)+sheet.rows.length;
 const rows=sheet.rows.map((r,i)=>{
   const height=i===0?32:Math.min(96,Math.max(31,...r.map((v,j)=>Math.ceil(String(v??'').length/Math.max(10,sheet.widths[j]-2))*15+5)));
   return `<row r="${i+1}" ht="${height}" customHeight="1">${r.map((v,j)=>{
     const ref=columnName(j)+(i+1),style=i===0?1:i%2?2:3;
     if(typeof v==='number'&&Number.isFinite(v))return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
     return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(v)}</t></is></c>`;
   }).join('')}</row>`;
 }).join('');
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

function utf8(str){
 // Also works in the pure test environment where TextEncoder is unavailable.
 const bytes=[];for(const c of str){const n=c.codePointAt(0);if(n<128)bytes.push(n);else if(n<2048)bytes.push(192|(n>>6),128|(n&63));else if(n<65536)bytes.push(224|(n>>12),128|((n>>6)&63),128|(n&63));else bytes.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63))}
 return Uint8Array.from(bytes);
}

function zipStore(files){
 const chunks=[],central=[];let offset=0,centralSize=0;
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 const crc=b=>{let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
 for(const [name,value] of files){
   const n=utf8(name),data=utf8(value),sum=crc(data);
   const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,sum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);
   const c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,sum,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);
   chunks.push(h,data);central.push(c);offset+=h.length+data.length;centralSize+=c.length;
 }
 const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 const result=new Uint8Array(offset+centralSize+22);let at=0;for(const part of [...chunks,...central,end]){result.set(part,at);at+=part.length}return result;
}

export function rowsForKnowledge(analysis,attributes){
 const byId=new Map(attributes.map(a=>[a.attributeId,a]));
 const domainById=new Map(analysis.domains.map(d=>[d.domain.id,d.domain.label]));
 const used=new Set();
 const kind={SIMPLE:'Simple',COMPLEMENTAIRE:'Complémentaire',CONDITIONNEL:'Conditionnel',VARIANTES_COEXISTANTES:'Variantes coexistantes'};
 const rows=[['Domaine','ID domaine','Groupe de connaissance','ID groupe','Logique','Identifiant canonique','Libellé de l’attribut','Types patrimoniaux autorisés','Type de donnée','Unité','Règle d’interprétation']];
 const groupRows=[['Domaine','ID groupe','Groupe','Logique','Attributs','Types patrimoniaux','Documenté','Absence établie','Partiel','Inconnu','Divergences','Hors périmètre démontré','Questions dans le périmètre','Couverture (%)','Règle d’interprétation']];
 for(const g of analysis.groups){
   const group=g.group;const domain=domainById.get(group.domain);if(!domain)throw Error('Domaine inconnu : '+group.domain);
   for(const id of group.attributes){
     const a=byId.get(id);
     if(!a||used.has(id))throw Error('Correspondance invalide : '+id);
     used.add(id);
     rows.push([domain,group.domain,group.label,group.id,kind[group.kind]||group.kind,id,a.label,a.objects.join(', '),a.dataType||'',a.unit||'',group.rule]);
   }
   const c=g.summary.counts;
   groupRows.push([domain,group.id,group.label,kind[group.kind]||group.kind,group.attributes.length,group.object_types.join(', '),c.DOCUMENTE,c.ABSENCE_ETABLIE,c.PARTIEL,c.INCONNU,c.CONTRADICTOIRE,c.HORS_PERIMETRE_DEMONTRE,g.summary.denominator,g.summary.coverage===null?'':Math.round(g.summary.coverage*10)/10,group.rule]);
 }
 if(used.size!==attributes.length)throw Error('Partition attributaire incomplète');
 return [
  {name:'Attributs',rows,widths:[30,12,39,25,24,49,47,28,24,17,75]},
  {name:'Groupes',rows:groupRows,widths:[30,25,39,24,13,28,14,16,12,12,15,21,19,17,75]},
  {name:'Lecture',rows:[['ARIANE — Référentiel de connaissance','Description'],['Attributs', 'Catalogue complet, une ligne par attribut canonique. Les filtres de la page ne limitent pas l’export.'],['Groupes','Une ligne par groupe. Les états agrégés portent sur CURRENT du programme consulté. Aucune valeur documentaire ni identité d’objet n’est exportée.'],['Couverture','(Documenté + Absence établie) / questions dans le périmètre ; hors périmètre démontré exclu.'],['Prudence','Un groupe non représenté dans CURRENT ne démontre pas l’absence physique. Une variante renseignée n’exclut pas les autres.'],['Source','Référentiel analytique embarqué de la V2 ; distinct des règles de captation.']],widths:[35,105]}
 ];
}

export function buildKnowledgeWorkbook(analysis,attributes){
 const sheets=rowsForKnowledge(analysis,attributes);
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const files=[
 ['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
 ['_rels/.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
 ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${xmlText(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
 ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${pkg}">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
 ['xl/styles.xml',`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF203864"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDF3FA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
 ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s)])
 ];
 return zipStore(files);
}
