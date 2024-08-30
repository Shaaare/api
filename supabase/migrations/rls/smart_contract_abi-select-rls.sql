DROP POLICY IF EXISTS "SELECT" ON "public"."smart_contract_abi";
CREATE POLICY "SELECT"
ON "public"."smart_contract_abi"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	check_ob_step_all_done()
)