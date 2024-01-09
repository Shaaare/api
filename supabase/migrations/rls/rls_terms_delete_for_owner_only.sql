CREATE POLICY "Enable delete of Terms for owner only" 
ON "public"."Terms"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = userId)