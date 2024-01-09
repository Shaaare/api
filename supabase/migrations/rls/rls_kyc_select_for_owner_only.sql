CREATE POLICY "Enable select for authenticated users only" ON "public"."KYC"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = userId)