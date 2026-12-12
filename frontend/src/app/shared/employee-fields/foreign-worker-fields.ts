export const FOREIGN_WORKER_GROUPS = [
  {
    "label": "ข้อมูลการติดตาม",
    "fields": [
      {
        "key": "owner",
        "label": "ผู้รับผิดชอบ",
        "type": "text"
      },
      {
        "key": "note",
        "label": "หมายเหตุ",
        "type": "textarea"
      }
    ]
  },
  {
    "label": "Passport",
    "fields": [
      {
        "key": "passportNumber",
        "label": "เลข Passport",
        "type": "text"
      },
      {
        "key": "passportRenew",
        "label": "วันที่ต่ออายุล่าสุด",
        "type": "date"
      },
      {
        "key": "passportEnd",
        "label": "วันหมดอายุ",
        "type": "date"
      }
    ]
  },
  {
    "label": "Work Permit",
    "fields": [
      {
        "key": "wpNumber",
        "label": "เลขใบอนุญาตทำงาน",
        "type": "text"
      },
      {
        "key": "wpRenew",
        "label": "วันที่ต่ออายุล่าสุด",
        "type": "date"
      },
      {
        "key": "wpStart",
        "label": "วันที่เริ่มดำเนินการต่อ",
        "type": "date"
      },
      {
        "key": "wpEnd",
        "label": "วันหมดอายุ",
        "type": "date"
      }
    ]
  },
  {
    "label": "Visa",
    "fields": [
      {
        "key": "visaType",
        "label": "ประเภทวีซ่า",
        "type": "text"
      },
      {
        "key": "visaRenew",
        "label": "วันที่ต่ออายุล่าสุด",
        "type": "date"
      },
      {
        "key": "visaStart",
        "label": "วันที่เริ่มดำเนินการต่อ",
        "type": "date"
      },
      {
        "key": "visaEnd",
        "label": "วันหมดอายุ",
        "type": "date"
      }
    ]
  },
  {
    "label": "รายงานตัว 90 วัน / ตม.30",
    "fields": [
      {
        "key": "reportLast",
        "label": "วันที่รายงานตัวล่าสุด",
        "type": "date"
      },
      {
        "key": "reportNext",
        "label": "กำหนดรายงานตัวครั้งถัดไป",
        "type": "date"
      },
      {
        "key": "tm30",
        "label": "วันที่แจ้ง ตม.30 ล่าสุด",
        "type": "date"
      }
    ]
  },
  {
    "label": "การต่อ MOU",
    "fields": [
      {
        "key": "mouRound",
        "label": "วันที่รอบต่อ MOU",
        "type": "date"
      },
      {"key":"mouEnd","label":"วันหมดอายุ MOU","type":"date"},
      {
        "key": "mouStatus",
        "label": "สถานะการดำเนินการ MOU",
        "type": "text"
      },
      {
        "key": "mouDocuments",
        "label": "รายการเอกสาร MOU / เอกสารที่เตรียมแล้ว",
        "type": "textarea"
      },
      {
        "key": "mouNote",
        "label": "หมายเหตุ MOU",
        "type": "textarea"
      }
    ]
  },
  {
    "label": "เลขอ้างอิงการทำ Work Permit",
    "fields": [
      {
        "key": "wpAppointment",
        "label": "วันที่รอบถ่าย / ทำใบอนุญาต",
        "type": "date"
      },
      {
        "key": "applicationNumber",
        "label": "เลขที่คำขอ",
        "type": "text"
      },
      {
        "key": "ewpSequence",
        "label": "ลำดับ E-WP",
        "type": "text"
      },
      {
        "key": "employmentStatus",
        "label": "สถานะพนักงาน (อยู่ / ออก)",
        "type": "status"
      },
      {
        "key": "wpReferenceNote",
        "label": "หมายเหตุเลขอ้างอิง",
        "type": "textarea"
      }
    ]
  },
  {
    "label": "เอกสารที่ต้องเตรียม",
    "fields": [
      {
        "key": "passportChecklist",
        "label": "Passport",
        "type": "textarea"
      },
      {
        "key": "wpChecklist",
        "label": "Work Permit",
        "type": "textarea"
      },
      {
        "key": "visaChecklist",
        "label": "Visa",
        "type": "textarea"
      },
      {
        "key": "reportChecklist",
        "label": "รายงานตัว 90 วัน",
        "type": "textarea"
      },
      {
        "key": "tm30Checklist",
        "label": "ตม.30",
        "type": "textarea"
      }
    ]
  }
];
