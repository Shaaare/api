CREATE OR REPLACE POLICY "Enable delete of user for owner only"
ON "public"."wallet"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())