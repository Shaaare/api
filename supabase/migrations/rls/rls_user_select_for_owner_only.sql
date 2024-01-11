CREATE OR REPLACE POLICY "Enable select of user for owner only" ON "public"."user"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = auth_id)