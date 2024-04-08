DROP POLICY IF EXISTS "SELECT" ON "public"."user";
CREATE POLICY "SELECT"
ON "public"."user"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
	auth.uid() = auth_id
)