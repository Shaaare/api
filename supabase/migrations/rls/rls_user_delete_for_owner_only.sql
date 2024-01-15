DROP POLICY IF EXISTS "Enable delete of user for owner only" ON "public"."user";
CREATE POLICY "Enable delete of user for owner only"
ON "public"."user"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = auth_id)