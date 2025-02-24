DROP POLICY IF EXISTS "UPDATE" ON "public"."rpc";
CREATE POLICY "UPDATE"
ON "public"."rpc"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)