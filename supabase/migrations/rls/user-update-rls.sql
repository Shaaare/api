DROP POLICY IF EXISTS "UPDATE" ON "public"."user";
CREATE POLICY "UPDATE"
ON "public"."user"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
	auth.uid() = auth_id
)
WITH CHECK (
	auth.uid() = auth_id
)