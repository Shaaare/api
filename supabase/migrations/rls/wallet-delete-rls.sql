DROP POLICY IF EXISTS "DELETE" ON "public"."wallet";
CREATE POLICY "DELETE"
ON "public"."wallet"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)