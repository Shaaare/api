DROP POLICY IF EXISTS "UPDATE" ON "public"."terms";
CREATE POLICY "UPDATE"
ON "public"."terms"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)
