DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON "public"."wallet";
CREATE POLICY "Enable insert for authenticated users only"
ON "public"."wallet"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)