CREATE OR REPLACE POLICY "Enable delete of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())