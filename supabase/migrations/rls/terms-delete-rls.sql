DROP POLICY IF EXISTS "DELETE" ON "public"."terms";
CREATE POLICY "DELETE"
ON "public"."terms"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)