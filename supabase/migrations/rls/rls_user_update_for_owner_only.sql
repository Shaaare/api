CREATE POLICY "Enable update for owner only" ON "public"."User"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = userId)
WITH CHECK (auth.uid() = userId)