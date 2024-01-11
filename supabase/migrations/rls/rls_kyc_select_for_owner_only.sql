CREATE OR REPLACE POLICY "Enable select for authenticated users only" ON "public"."kyc"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (auth.uid() = user_id)