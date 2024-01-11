CREATE OR REPLACE POLICY "Enable delete of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = user_id)