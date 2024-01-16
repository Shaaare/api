DROP POLICY IF EXISTS "Enable insert of wallet for authenticated users only" ON "public"."wallet";
CREATE POLICY "Enable insert of wallet for authenticated users only"
ON "public"."wallet"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)