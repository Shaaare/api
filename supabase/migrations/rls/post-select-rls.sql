DROP POLICY IF EXISTS "SELECT" ON "public"."post";
CREATE POLICY "SELECT"
ON "public"."post"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	check_ob_step_all_done()
)