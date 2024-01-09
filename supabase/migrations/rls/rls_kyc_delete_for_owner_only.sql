CREATE POLICY "Enable delete for owner only" ON "public"."KYC"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = userId)