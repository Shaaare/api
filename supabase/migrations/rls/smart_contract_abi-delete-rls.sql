DROP POLICY IF EXISTS "DELETE" ON "public"."smart_contract_abi";
CREATE POLICY "DELETE"
ON "public"."smart_contract_abi"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)