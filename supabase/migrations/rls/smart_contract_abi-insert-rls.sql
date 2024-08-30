DROP POLICY IF EXISTS "INSERT" ON "public"."smart_contract_abi";
CREATE POLICY "INSERT"
ON "public"."smart_contract_abi"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)