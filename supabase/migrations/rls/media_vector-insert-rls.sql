DROP POLICY IF EXISTS "INSERT" ON "public"."media_vector";
CREATE POLICY "INSERT"
ON "public"."media_vector"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)