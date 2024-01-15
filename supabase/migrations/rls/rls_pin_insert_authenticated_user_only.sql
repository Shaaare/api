DROP POLICY IF EXISTS "Enable insert of pin for authenticated users only" ON "public"."pin";
CREATE POLICY "Enable insert of pin for authenticated users only"
ON "public"."pin"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)