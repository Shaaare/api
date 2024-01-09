CREATE POLICY "Enable delete for owner only" ON "public"."User"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = _id)