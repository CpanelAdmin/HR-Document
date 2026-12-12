(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('pizzip'),require('docxtemplater'),require('pdf-lib'),require('@pdf-lib/fontkit'));else root.TemplateEngine=factory(root.PizZip,root.docxtemplater,root.PDFLib,root.fontkit)})(typeof globalThis!=='undefined'?globalThis:this,function(PizZip,Docxtemplater,PDFLib,fontkit){
  'use strict';
  const xmlDecode=text=>text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,entity)=>entity[0]==='#'?String.fromCodePoint(entity[1].toLowerCase()==='x'?parseInt(entity.slice(2),16):parseInt(entity.slice(1),10)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[entity]));
  function wordZip(bytes){let zip;try{zip=new PizZip(bytes)}catch{throw Error('ไฟล์ Word ไม่ถูกต้อง กรุณาใช้ไฟล์ .docx')}
    if(!zip.file('word/document.xml'))throw Error('ไม่พบเนื้อหา Word ในไฟล์นี้');
    const size=Object.values(zip.files).reduce((sum,f)=>sum+(f._data?.uncompressedSize||0),0);if(size>100*1024*1024)throw Error('เนื้อหาไฟล์ Word ใหญ่เกิน 100 MB หลังคลายบีบอัด');
    return zip;
  }
  function wordTemplate(zip){return new Docxtemplater(zip,{delimiters:{start:'{{',end:'}}'},paragraphLoop:false,linebreaks:true,parser:tag=>({get:scope=>Object.hasOwn(scope,tag.trim())?scope[tag.trim()]:undefined}),nullGetter:()=>{throw Error('มีช่องข้อมูลใน Word ที่ยังไม่ได้กรอก')}})}
  function analyzeWord(bytes){const zip=wordZip(bytes),tags=new Set();
    for(const name of Object.keys(zip.files).filter(n=>/^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n))){const xml=zip.file(name).asText();
      for(const p of xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)||[]){const text=[...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m=>xmlDecode(m[1])).join('');for(const match of text.matchAll(/\{\{([^{}]+)\}\}/g)){const tag=match[1].trim();if(!tag||/[#/@^%{}]/.test(tag))throw Error('รองรับช่องข้อความแบบ {{name}} เท่านั้น ยังไม่รองรับ loop หรือช่องรูปภาพ');tags.add(tag)}}
    }
    if(tags.size>150)throw Error('แม่แบบมีช่องข้อมูลเกิน 150 ช่อง');
    try{wordTemplate(zip)}catch(error){throw Error('รูปแบบช่องข้อมูล Word ไม่ถูกต้อง: '+(error.properties?.errors?.map(e=>e.properties?.explanation).join('; ')||error.message))}
    if(!tags.size)throw Error('ไม่พบช่อง {{...}} กรุณาใส่ช่อง เช่น {{name}} หรือ {{ชื่อพนักงาน}} ใน Word แล้วนำเข้าอีกครั้ง');
    return {kind:'docx',fields:[...tags].map(target=>({target,type:'text'}))};
  }
  function fillWord(bytes,values){const doc=wordTemplate(wordZip(bytes));doc.render(values);return doc.getZip().generate({type:'uint8array',compression:'DEFLATE'});}
  async function loadPDF(bytes){let doc;try{doc=await PDFLib.PDFDocument.load(bytes)}catch{throw Error('อ่าน PDF ไม่ได้ ไฟล์อาจเสียหายหรือมีรหัสผ่าน กรุณาใช้ไฟล์ที่เปิดได้โดยไม่มีรหัสผ่าน')}
    if(doc.isEncrypted)throw Error('ไม่รองรับ PDF ที่เข้ารหัส');if(doc.getPageCount()>100)throw Error('รองรับ PDF ไม่เกิน 100 หน้า');
    const form=doc.getForm();if(form.hasXFA())throw Error('ยังไม่รองรับ PDF แบบ XFA กรุณาส่งออกเป็น PDF ปกติก่อน');
    if(form.getFields().some(f=>f instanceof PDFLib.PDFSignature))throw Error('ไฟล์นี้มีช่องลายเซ็นดิจิทัล กรุณาใช้แม่แบบที่ไม่มีลายเซ็นดิจิทัล');
    return doc;
  }
  async function analyzePDF(bytes){const doc=await loadPDF(bytes);const fields=doc.getForm().getFields().map(f=>({target:f.getName(),type:f instanceof PDFLib.PDFTextField?'text':f instanceof PDFLib.PDFCheckBox?'checkbox':f instanceof PDFLib.PDFDropdown?'dropdown':f instanceof PDFLib.PDFRadioGroup?'radio':'unsupported',options:typeof f.getOptions==='function'?f.getOptions():[]}));if(fields.length>150)throw Error('PDF มีช่องฟอร์มเกิน 150 ช่อง');return{kind:'pdf',fields,pages:doc.getPages().map(p=>({width:p.getWidth(),height:p.getHeight(),rotation:p.getRotation().angle}))};}
  function wrappedText(value,font,size,width){const result=[];for(const paragraph of String(value).split(/\r?\n/)){let line='';const segments=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('th',{granularity:'grapheme'}).segment(paragraph)].map(s=>s.segment):Array.from(paragraph);for(const c of segments){if(line&&font.widthOfTextAtSize(line+c,size)>width){result.push(line);line=c}else line+=c}result.push(line)}return result;}
  // pdf-lib's default encoder omits GPOS offsets. Explicit positioned glyphs retain Thai marks.
  function textWidth(text,face,size){return face.layout(String(text)).positions.reduce((sum,p)=>sum+p.xAdvance,0)*size/face.unitsPerEm}
  function shapedOperators(text,face,fontName,size,x,y,rotation=0){const run=face.layout(String(text));const scale=size/face.unitsPerEm,angle=rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);let cursorX=0,cursorY=0;const ops=[PDFLib.beginText(),PDFLib.setFontAndSize(fontName,size)];run.glyphs.forEach((glyph,i)=>{const p=run.positions[i];const gx=(cursorX+p.xOffset)*scale,gy=(cursorY+p.yOffset)*scale;ops.push(PDFLib.setTextMatrix(c,s,-s,c,x+c*gx-s*gy,y+s*gx+c*gy),PDFLib.showText(PDFLib.PDFHexString.of(glyph.id.toString(16).padStart(4,'0'))));cursorX+=p.xAdvance;cursorY+=p.yAdvance});ops.push(PDFLib.endText());return ops}
  function drawShapedText(page,text,{font,face,size=12,x,y,rotation=0,color=PDFLib.rgb(0,0,0)}){const fontName=page.node.newFontDictionary(font.name,font.ref);page.pushOperators(PDFLib.pushGraphicsState(),PDFLib.setFillingColor(color),...shapedOperators(text,face,fontName,size,x,y,rotation),PDFLib.popGraphicsState())}
  function textAppearance(face,size){return (field,widget,font)=>{const defaults=PDFLib.defaultTextFieldAppearanceProvider(field,widget,font);if(field.isCombed())return defaults;const rect=widget.getRectangle();const rotation=widget.getAppearanceCharacteristics()?.getRotation()||0;const width=rotation%180===0?rect.width:rect.height,height=rotation%180===0?rect.height:rect.width;const padding=(widget.getBorderStyle()?.getWidth()||0)+3;const metric={widthOfTextAtSize:(text,s)=>textWidth(text,face,s)};const lines=field.isMultiline()?wrappedText(field.getText()||'',metric,size,width-padding*2):[field.getText()||''];const lineHeight=size*1.5;if(lines.length*lineHeight>height-padding*2&&field.isMultiline())throw Error('ข้อความหลายบรรทัดยาวเกินช่อง PDF: '+field.getName());const startY=field.isMultiline()?height-padding-size:(height-(face.ascent-face.descent)*size/face.unitsPerEm)/2-face.descent*size/face.unitsPerEm;const textOps=[];lines.forEach((line,i)=>{const w=textWidth(line,face,size);const x=field.getAlignment()===1?(width-w)/2:field.getAlignment()===2?width-padding-w:padding;textOps.push(...shapedOperators(line,face,PDFLib.PDFName.of(font.name),size,x,startY-i*lineHeight))});let within=false,replaced=false;const out=[];for(const op of defaults){if(op.name==='BT'){within=true;if(!replaced){out.push(...textOps);replaced=true}}else if(op.name==='ET')within=false;else if(!within)out.push(op)}return out}}
  async function fillPDF(bytes,values,mappings,overlays,fontBytes){overlays=[...overlays,...mappings.filter(m=>m.type==='overlay')];mappings=mappings.filter(m=>m.type!=='overlay');const doc=await loadPDF(bytes);doc.registerFontkit(fontkit);const font=await doc.embedFont(fontBytes,{subset:false});const face=fontkit.create(fontBytes);const metric={widthOfTextAtSize:(text,size)=>textWidth(text,face,size)};const form=doc.getForm();
    for(const map of mappings){if(map.source==='skip'||map.type==='unsupported')continue;const field=form.getField(map.target);const value=values[map.target]??'';
      if(map.type==='text'){field.setText(String(value));let size=12;const rects=field.acroField.getWidgets().map(w=>w.getRectangle());const width=Math.min(...rects.map(r=>r.width-8));if(!field.isMultiline()){while(size>8&&textWidth(value,face,size)>width)size-=0.5;if(textWidth(value,face,size)>width)throw Error('ข้อความยาวเกินช่อง PDF: '+map.target+' กรุณาย่อข้อความหรือปรับแม่แบบ')}field.setFontSize(size);field.updateAppearances(font,textAppearance(face,size))}
      else if(map.type==='checkbox'){if(value===true||value==='true'||value==='yes'||value==='1')field.check();else field.uncheck()}
      else if(map.type==='dropdown'||map.type==='radio'){if(value!==''&&!field.getOptions().includes(String(value)))throw Error('ค่าที่เลือกไม่ตรงกับตัวเลือกใน PDF: '+map.target);if(value==='')field.clear();else field.select(String(value));if(map.type==='dropdown')field.updateAppearances(font)}
    }
    for(const overlay of overlays){if(overlay.source==='skip')continue;const page=doc.getPage(overlay.page);const lines=wrappedText(values[overlay.target]??'',metric,overlay.size,overlay.width);const lineHeight=overlay.size*1.5;const angle=overlay.rotation||0;const radians=angle*Math.PI/180;const advanceX=Math.sin(radians)*lineHeight,advanceY=-Math.cos(radians)*lineHeight;
      if(overlay.maxHeight&&lines.length*lineHeight>overlay.maxHeight)throw Error('ข้อความยาวเกินพื้นที่ที่กำหนด: '+overlay.label+' กรุณาย่อข้อความหรือปรับขนาดพื้นที่');
      lines.forEach((line,i)=>drawShapedText(page,line,{x:overlay.x+advanceX*i,y:overlay.y+advanceY*i,size:overlay.size,font,face,rotation:angle}));
    }
    return doc.save({updateFieldAppearances:false});
  }
  return {analyzeWord,fillWord,analyzePDF,fillPDF,wrappedText,drawShapedText};
});
