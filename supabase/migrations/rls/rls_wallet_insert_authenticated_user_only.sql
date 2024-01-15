CREATE OR REPLACE POLICY "Enable insert for authenticated users only"
ON "public"."wallet"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)