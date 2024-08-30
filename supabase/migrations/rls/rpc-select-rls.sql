DROP POLICY IF EXISTS "SELECT" ON "public"."rpc";
CREATE POLICY "SELECT"
ON "public"."rpc"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	check_ob_step_all_done()
)