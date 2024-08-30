DROP POLICY IF EXISTS "UPDATE" ON "public"."prompt";
CREATE POLICY "UPDATE"
ON "public"."prompt"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)