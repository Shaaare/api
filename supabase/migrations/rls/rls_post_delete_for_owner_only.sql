CREATE OR REPLACE POLICY "Enable delete for owner only"
ON "public"."post"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())