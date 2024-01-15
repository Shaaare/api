DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON "public"."pin";
CREATE POLICY "Enable insert for authenticated users only"
ON "public"."pin"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)