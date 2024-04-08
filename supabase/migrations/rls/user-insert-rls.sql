DROP POLICY IF EXISTS "INSERT" ON "public"."user";
CREATE POLICY "INSERT"
ON "public"."user"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
	auth_id = auth.uid()
)