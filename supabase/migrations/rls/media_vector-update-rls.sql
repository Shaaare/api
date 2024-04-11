DROP POLICY IF EXISTS "UPDATE" ON "public"."media_vector";
CREATE POLICY "UPDATE"
ON "public"."media_vector"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)