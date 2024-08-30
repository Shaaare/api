DROP POLICY IF EXISTS "DELETE" ON "public"."token";
CREATE POLICY "DELETE"
ON "public"."token"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)