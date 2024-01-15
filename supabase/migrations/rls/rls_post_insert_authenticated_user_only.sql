DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON "public"."post";
CREATE POLICY "Enable insert for authenticated users only"
ON "public"."post"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)