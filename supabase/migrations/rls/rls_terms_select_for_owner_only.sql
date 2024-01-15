CREATE OR REPLACE POLICY "Enable select of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())