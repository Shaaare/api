CREATE OR REPLACE POLICY "Enable update of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())
WITH CHECK (user_id = SELECT id FROM user WHERE auth_id = auth.uid())
