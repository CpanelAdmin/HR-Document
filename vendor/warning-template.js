(function(root){
const node=typeof module==='object'&&module.exports;const lib=node?require('pdf-lib'):root.PDFLib,kit=node?require('@pdf-lib/fontkit'):root.fontkit,engine=node?require('../template-engine'):root.TemplateEngine;
const date=v=>v?new Date(v+'T12:00:00Z').toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'long',year:'numeric'}):'........................';
async function render(m,e,history,fontBytes,logoBytes){
 const pdf=await lib.PDFDocument.create();pdf.registerFontkit(kit);const font=await pdf.embedFont(fontBytes),face=kit.create(new Uint8Array(fontBytes)),logo=await pdf.embedPng(logoBytes);let page,y;const size=11,line=16,left=30,width=552;
 const draw=(text,x,top,s=size)=>engine.drawShapedText(page,String(text),{x,y:792-top,size:s,font,face,color:lib.rgb(0,0,0)});
 const lines=(text,w=width,s=size)=>{let out=[];for(const part of String(text||'................................').split('\n')){let current='';for(const {segment} of new Intl.Segmenter('th',{granularity:'grapheme'}).segment(part)){if(current&&font.widthOfTextAtSize(current+segment,s)>w){out.push(current);current='';}current+=segment;}out.push(current);}return out;};
 function newPage(){page=pdf.addPage([612,792]);draw('F-HR-011',525,40);page.drawImage(logo,{x:209.5,y:684,width:193,height:39});y=128;const title=(m.documentType||'บันทึกการตักเตือนเป็นหนังสือ')+'   ครั้งที่ '+(m.occurrence||1);draw(title,(612-font.widthOfTextAtSize(title,13))/2,y,13);y+=24;draw('วันที่ '+date(m.date),365,y);y+=24;}
 const ensure=h=>{if(y+h>746)newPage();};
 function para(text,indent=0){for(const t of lines(text,width-indent)){ensure(line);draw(t,left+indent,y);y+=line;}y+=5;}
 newPage();para('ถึง นาย/นาง/นางสาว '+(e.name||'................................')+'    รหัสพนักงาน '+(e.employeeId||'................'));para('ตำแหน่ง '+(e.position||'................')+'    สังกัดหน่วยงาน/แผนก '+(e.department||'................'));
 para('เนื่องจากท่านได้กระทำการฝ่าฝืนกฏระเบียบข้อบังคับของบริษัท ที่กล่าวคือ '+(m.detail||'................................')+' การกระทำดังกล่าวเป็นการทำความผิดระเบียบข้อบังคับทำงานของบริษัท หมวดวินัยและโทษทางวินัย “'+(m.ruleTitle||'................................')+'”');
 para('ข้อ '+(m.rule||'....')+' ซึ่งในรอบหนึ่งปีที่ผ่านมา ท่านเคยได้รับการพิจารณาลงโทษทางวินัยมาแล้วดังนี้');
 function tableRow(values,head=false){const cell=width/4;const wrapped=values.map(v=>lines(v,cell-12,10));const h=Math.max(...wrapped.map(a=>a.length))*14+14;ensure(h+4);for(let i=0;i<4;i++){page.drawRectangle({x:left+i*cell,y:792-y-h+11,width:cell,height:h,borderWidth:.6,borderColor:lib.rgb(0,0,0)});wrapped[i].forEach((t,j)=>draw(t,left+i*cell+6,y+j*14,10));}y+=h;}
 tableRow(['วัน/เดือน/ปี','สาเหตุ','ประเภทการลงโทษ','หัวหน้างาน'],true);
 if(history.length)for(const r of history){if(y+Math.max(...[r.detail,r.documentType,r.supervisor].map(t=>lines(t,width/4-12,10).length))*14+20>746){newPage();tableRow(['วัน/เดือน/ปี','สาเหตุ','ประเภทการลงโทษ','หัวหน้างาน']);}tableRow([date(r.date),r.detail,r.documentType,r.supervisor]);}else tableRow(['—','ไม่พบประวัติการตักเตือนในรอบหนึ่งปี','—','—']);y+=15;
 para('ดังนั้น จึงเห็นสมควรให้ดำเนินมาตราการพิจารณาโทษทางวินัยครั้งนี้ โดย'+(m.penaltyClause||'................................'),10);para('จึงแจ้งมาเพื่อทราบ',24);para('ตักเตือนเป็นหนังสือ หัวหน้างานแจ้งให้พนักงานทราบทันที หลังจากได้พิจารณาโทษแล้ว');
 ensure(172);for(let row=0;row<2;row++){for(let col=0;col<2;col++){let i=row*2+col,x=left+col*width/2;page.drawRectangle({x,y:792-y-70,width:width/2,height:82,borderWidth:.6,borderColor:lib.rgb(0,0,0)});draw(['1.หัวหน้างาน/ผู้บังคับบัญชาโดยตรง','2.หัวหน้าหน่วยงาน/ผู้จัดการ','3.เจ้าหน้าที่ฝ่ายทรัพยากรบุคคล','4.กรรมการบริษัท'][i],x+14,y+4,10);draw('ลงชื่อ............................................',x+38,y+24);draw('( '+(m[['supervisor','manager','hr','director'][i]]||'................................')+' )',x+30,y+42,10);draw('วันที่............................',x+65,y+60);}y+=82;}y+=24;
 para('พนักงานรับทราบคำสั่ง ลงชื่อ...............................................................วันที่.................................');para('หมายเหตุ ผู้บังคับบัญชาตามสายงาน จะเป็นผู้ส่งหนังสือฉบับพร้อมสำเนา แก่ฝ่ายทรัพยากรบุคคลภายใน 1 วัน หลังจากออกคำสั่ง พนักงานไม่ยอมเซ็นชื่อจึงปิดประกาศไว้');
 pdf.getPages().forEach((p,i)=>p.drawText((i+1)+' / '+pdf.getPageCount(),{x:550,y:18,size:8,font}));return pdf.save();
}
const api={render,date};if(node)module.exports=api;else root.WarningTemplate=api;
})(typeof globalThis!=='undefined'?globalThis:this);
