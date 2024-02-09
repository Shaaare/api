DROP POLICY IF EXISTS "SELECT" ON "public"."user_report";
CREATE POLICY "SELECT"
ON "public"."user_report"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  AND check_ob_step_all_done()
)