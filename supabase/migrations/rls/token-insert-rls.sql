DROP POLICY IF EXISTS "INSERT" ON "public"."token";
CREATE POLICY "INSERT"
ON "public"."token"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)