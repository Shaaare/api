DROP POLICY IF EXISTS "UPDATE" ON "public"."post";
CREATE POLICY "UPDATE"
ON "public"."post"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)