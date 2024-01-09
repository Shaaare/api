CREATE POLICY "Enable update for owner only" ON "public"."KYC"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = userId)
WITH CHECK (auth.uid() = userId)