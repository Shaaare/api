DROP POLICY IF EXISTS "SELECT" ON "public"."relayer";
CREATE POLICY "SELECT"
ON "public"."relayer"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	check_ob_step_all_done()
)