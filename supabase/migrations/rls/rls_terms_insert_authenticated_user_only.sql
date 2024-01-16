DROP POLICY IF EXISTS "Enable insert of terms for authenticated users only" ON "public"."terms";
CREATE POLICY "Enable insert of terms for authenticated users only" 
ON "public"."terms"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)