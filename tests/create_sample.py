from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

out = Path(__file__).resolve().parent.parent / 'samples'
out.mkdir(exist_ok=True)
doc = Document()
section = doc.sections[0]
section.page_width, section.page_height = Cm(21), Cm(29.7)
section.top_margin = section.bottom_margin = Cm(2)
section.left_margin = section.right_margin = Cm(2.2)
normal = doc.styles['Normal']
normal.font.name = 'Sarabun'
normal.font.size = Pt(14)
normal.paragraph_format.space_after = Pt(10)
normal.element.rPr.rFonts.set(qn('w:eastAsia'), 'Sarabun')
normal.element.rPr.rFonts.set(qn('w:cs'), 'Sarabun')
header = section.header.paragraphs[0]
header.text = 'DOCFLOW  /  {{department}}'
header.runs[0].font.size = Pt(10)
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run('แบบข้อมูลพนักงานใหม่')
run.bold = True
run.font.size = Pt(22)
doc.add_paragraph('วันที่ออกเอกสาร {{date}}')
p = doc.add_paragraph('ชื่อ–นามสกุล ')
# Deliberately split a tag between Word runs to exercise real-world templates.
p.add_run('{{na').bold = True
p.add_run('me}}').bold = True
table = doc.add_table(rows=0, cols=2)
table.style = 'Table Grid'
for label, tag in [('รหัสพนักงาน', '{{employeeId}}'), ('ตำแหน่ง', '{{position}}'), ('แผนก', '{{department}}'), ('วันที่เริ่มงาน', '{{startDate}}'), ('อีเมล', '{{email}}')]:
    cells = table.add_row().cells
    cells[0].text, cells[1].text = label, tag
doc.add_paragraph('')
doc.add_paragraph('ข้าพเจ้าขอรับรองว่าข้อมูลข้างต้นตรงตามข้อมูลที่ได้แจ้งไว้กับฝ่ายบุคคล')
doc.add_paragraph('')
doc.add_paragraph('ลงชื่อ ........................................................')
doc.add_paragraph('({{name}})')
footer = section.footer.paragraphs[0]
footer.text = 'เอกสารตัวอย่างสำหรับทดสอบระบบ  |  {{employeeId}}'
footer.runs[0].font.size = Pt(10)
doc.save(out / 'employee-template.docx')
print(out / 'employee-template.docx')
