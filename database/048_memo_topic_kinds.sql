BEGIN;
ALTER TABLE "MemoTopic" ADD COLUMN IF NOT EXISTS "Kind" text NOT NULL DEFAULT 'legacy' CHECK ("Kind" IN ('legacy','positive','negative'));
DO $$
DECLARE source record; category text; new_id integer; weight jsonb; rules jsonb;
BEGIN
SELECT "RulesJson"::jsonb INTO rules FROM "AssessmentMaster" WHERE "Id"=1 FOR UPDATE;
FOR source IN SELECT * FROM "MemoTopic" WHERE "Kind"='legacy' ORDER BY "Id" LOOP
 FOREACH category IN ARRAY ARRAY['positive','negative'] LOOP
  IF NOT EXISTS (SELECT 1 FROM "MemoTopic" WHERE "Kind"=category AND "Name"=source."Name") THEN
   SELECT COALESCE(MAX("Id"),0)+1 INTO new_id FROM "MemoTopic";
   INSERT INTO "MemoTopic" ("Id","Name","Kind","PositiveExample","NegativeExample","EvaluationTopics","Version","NameMy","DescriptionMy") VALUES (new_id,source."Name",category,source."PositiveExample",source."NegativeExample",source."EvaluationTopics",0,'','');
   SELECT value INTO weight FROM jsonb_array_elements(rules->'memo') WHERE (value->>'topicId')::int=source."Id";
   rules=jsonb_set(rules,'{memo}',COALESCE(rules->'memo','[]'::jsonb)||jsonb_build_array(jsonb_build_object('topicId',new_id,'positive',CASE WHEN category='positive' THEN COALESCE((weight->>'positive')::numeric,0) ELSE 0 END,'negative',CASE WHEN category='negative' THEN COALESCE((weight->>'negative')::numeric,0) ELSE 0 END)));
  END IF;
 END LOOP;
END LOOP;
UPDATE "AssessmentMaster" SET "RulesJson"=rules::text,"Version"="Version"+1 WHERE "Id"=1 AND "RulesJson"::jsonb IS DISTINCT FROM rules;
END $$;
COMMIT;
