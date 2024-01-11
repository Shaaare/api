CREATE OR REPLACE POLICY "Enable delete for owner only" ON "public"."kyc"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = user_id)