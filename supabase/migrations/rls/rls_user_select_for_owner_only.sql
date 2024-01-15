DROP POLICY IF EXISTS "Enable select of user for owner only" ON "public"."user";
CREATE POLICY "Enable select of user for owner only"
ON "public"."user"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = auth_id)