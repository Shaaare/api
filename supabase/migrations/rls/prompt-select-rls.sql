DROP POLICY IF EXISTS "SELECT" ON "public"."prompt";
CREATE POLICY "SELECT"
ON "public"."prompt"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	check_ob_step_all_done()
)