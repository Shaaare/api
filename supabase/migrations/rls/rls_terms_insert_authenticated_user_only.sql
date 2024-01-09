CREATE POLICY "Enable insert of Terms for authenticated users only" 
ON "public"."Terms"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)