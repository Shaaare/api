DROP POLICY IF EXISTS "UPDATE" ON "public"."transaction";
CREATE POLICY "UPDATE"
ON "public"."transaction"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)