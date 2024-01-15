DROP POLICY IF EXISTS "Enable update of user for owner only" ON "public"."user";
CREATE POLICY "Enable update of user for owner only"
ON "public"."user"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = auth_id)
WITH CHECK (auth.uid() = auth_id)