CREATE POLICY "Enable insert for authenticated users only" ON "public"."KYC"
AS PERMISSIVE FOR INSERT
TO authenticated

WITH CHECK (true)