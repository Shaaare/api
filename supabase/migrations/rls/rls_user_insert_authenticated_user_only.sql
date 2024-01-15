DROP POLICY IF EXISTS "Enable insert of user for authenticated users only" ON "public"."user";
CREATE POLICY "Enable insert of user for authenticated users only"
ON "public"."user"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)