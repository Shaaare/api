DROP POLICY IF EXISTS "INSERT" ON "public"."prompt";
CREATE POLICY "INSERT"
ON "public"."prompt"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)