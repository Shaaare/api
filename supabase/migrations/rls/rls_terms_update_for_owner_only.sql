CREATE OR REPLACE POLICY "Enable update of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)  
WITH CHECK (auth.uid() = user_id)