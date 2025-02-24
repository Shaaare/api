DROP POLICY IF EXISTS "UPDATE" ON "public"."relayer";
CREATE POLICY "UPDATE"
ON "public"."relayer"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)