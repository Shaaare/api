CREATE OR REPLACE POLICY "Enable select of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = user_id) 