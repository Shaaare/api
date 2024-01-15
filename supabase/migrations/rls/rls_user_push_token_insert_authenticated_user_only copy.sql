DROP POLICY IF EXISTS "Enable insert of user_push_token for authenticated users only" ON "public"."user_push_token";
CREATE POLICY "Enable insert of user_push_token for authenticated users only"
ON "public"."user_push_token"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (true)