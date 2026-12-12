BEGIN;
ALTER TABLE "AssessmentCriterion" ADD COLUMN IF NOT EXISTS "NameMy" text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS "DescriptionMy" text NOT NULL DEFAULT '';
ALTER TABLE "MemoTopic" ADD COLUMN IF NOT EXISTS "NameMy" text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS "DescriptionMy" text NOT NULL DEFAULT '';
UPDATE "AssessmentCriterion" SET "NameMy"=CASE "Id" WHEN 1001 THEN 'အလုပ်အရည်အသွေး' WHEN 1002 THEN 'လုပ်ငန်းဆိုင်ရာ အသိပညာ' WHEN 1003 THEN 'လုပ်ငန်းခွင် စည်းကမ်းလိုက်နာမှု' WHEN 1004 THEN 'ကြိုးစားအားထုတ်မှုနှင့် တာဝန်ယူမှု' WHEN 1005 THEN 'အခြားသူများနှင့် ပူးပေါင်းဆောင်ရွက်မှု' END,
"DescriptionMy"=CASE "Id" WHEN 1001 THEN 'အလုပ်ကို မှန်ကန်ပြည့်စုံစွာ လုပ်ဆောင်နိုင်မှုကို အကဲဖြတ်ပါ။' WHEN 1002 THEN 'မိမိတာဝန်နှင့် လုပ်ငန်းလုပ်ဆောင်ပုံကို နားလည်မှုကို အကဲဖြတ်ပါ။' WHEN 1003 THEN 'လုပ်ငန်းခွင် စည်းကမ်းများကို လိုက်နာမှုကို အကဲဖြတ်ပါ။' WHEN 1004 THEN 'အလုပ်အပေါ် ကြိုးစားအားထုတ်မှုနှင့် တာဝန်ယူမှုကို အကဲဖြတ်ပါ။' WHEN 1005 THEN 'လုပ်ဖော်ကိုင်ဖက်များနှင့် ကောင်းမွန်စွာ ပူးပေါင်းလုပ်ဆောင်နိုင်မှုကို အကဲဖြတ်ပါ။' END
WHERE "AssessmentType"='training' AND "Id" BETWEEN 1001 AND 1005 AND "NameMy"='';
COMMIT;
