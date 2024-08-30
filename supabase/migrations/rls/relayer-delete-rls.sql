DROP POLICY IF EXISTS "DELETE" ON "public"."relayer";
CREATE POLICY "DELETE"
ON "public"."relayer"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)