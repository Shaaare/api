DROP POLICY IF EXISTS "UPDATE" ON "public"."kyc";
CREATE POLICY "UPDATE"
ON "public"."kyc"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)