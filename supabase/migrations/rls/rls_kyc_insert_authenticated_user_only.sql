DROP POLICY IF EXISTS "Enable insert of kyc for authenticated users only" ON "public"."kyc";
CREATE POLICY "Enable insert of kyc for authenticated users only"
ON "public"."kyc"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)