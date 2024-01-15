CREATE OR REPLACE POLICY "Enable select for authenticated users only"
ON "public"."pin"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())