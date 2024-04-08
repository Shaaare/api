DROP POLICY IF EXISTS "INSERT" ON "public"."user_report";
CREATE POLICY "INSERT"
ON "public"."user_report"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
	user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  AND check_ob_step_all_done()
)