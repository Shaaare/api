DROP POLICY IF EXISTS "UPDATE" ON "public"."smart_contract_abi";
CREATE POLICY "UPDATE"
ON "public"."smart_contract_abi"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)