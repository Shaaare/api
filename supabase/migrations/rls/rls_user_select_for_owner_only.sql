CREATE POLICY "Enable select for owner only" ON "public"."User"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = userId)