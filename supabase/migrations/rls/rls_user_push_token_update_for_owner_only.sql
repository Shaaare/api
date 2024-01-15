DROP POLICY IF EXISTS "Enable update of user_push_token for owner only" ON "public"."user_push_token";
CREATE POLICY "Enable update of user_push_token for owner only"
ON "public"."user_push_token"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)