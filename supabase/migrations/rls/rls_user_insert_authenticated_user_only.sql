CREATE OR REPLACE POLICY "Enable insert of user for authenticated users only"
ON "public"."user"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)