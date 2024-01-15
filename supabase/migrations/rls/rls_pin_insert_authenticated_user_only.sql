CREATE OR REPLACE POLICY "Enable insert for authenticated users only"
ON "public"."pin"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)