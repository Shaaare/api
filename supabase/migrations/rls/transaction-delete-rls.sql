DROP POLICY IF EXISTS "DELETE" ON "public"."transaction";
CREATE POLICY "DELETE"
ON "public"."transaction"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)