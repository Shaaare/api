DROP POLICY IF EXISTS "INSERT" ON "public"."user_report";
CREATE POLICY "INSERT"
ON "public"."user_report"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (check_ob_step_all_done())