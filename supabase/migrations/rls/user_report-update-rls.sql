DROP POLICY IF EXISTS "UPDATE" ON "public"."user_report";
CREATE POLICY "UPDATE"
ON "public"."user_report"
AS PERMISSIVE FOR UPDATE
TO service_role