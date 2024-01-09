CREATE POLICY "Enable select of Terms for owner only" 
ON "public"."Terms"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = userId)  
WITH CHECK (auth.uid() = userId)