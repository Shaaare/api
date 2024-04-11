DROP POLICY IF EXISTS "SELECT" ON "public"."media_vector";
CREATE POLICY "SELECT"
ON "public"."media_vector"
AS PERMISSIVE FOR SELECT
TO service_role
USING (
	true
)