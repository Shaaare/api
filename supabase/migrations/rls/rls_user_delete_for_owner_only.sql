CREATE OR REPLACE POLICY "Enable delete of user for owner only"
ON "public"."user"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = auth_id)