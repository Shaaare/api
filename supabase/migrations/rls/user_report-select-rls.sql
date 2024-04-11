DROP POLICY IF EXISTS "SELECT" ON "public"."user_report";
CREATE POLICY "SELECT"
ON "public"."user_report"
AS PERMISSIVE FOR SELECT
TO service_role
USING (
	true
)