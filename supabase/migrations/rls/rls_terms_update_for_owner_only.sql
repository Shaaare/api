CREATE POLICY "Enable update of Terms for owner only" 
ON "public"."Terms"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = userId)  
WITH CHECK (auth.uid() = userId)