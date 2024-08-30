DROP POLICY IF EXISTS "UPDATE" ON "public"."token";
CREATE POLICY "UPDATE"
ON "public"."token"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)