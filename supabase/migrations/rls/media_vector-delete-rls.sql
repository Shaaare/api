DROP POLICY IF EXISTS "DELETE" ON "public"."media_vector";
CREATE POLICY "DELETE"
ON "public"."media_vector"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)