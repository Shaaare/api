DROP POLICY IF EXISTS "DELETE" ON "public"."prompt";
CREATE POLICY "DELETE"
ON "public"."prompt"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)