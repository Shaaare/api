DROP POLICY IF EXISTS "INSERT" ON "public"."relayer";
CREATE POLICY "INSERT"
ON "public"."relayer"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)