DROP POLICY IF EXISTS "Enable select of user_push_token for owner only" ON "public"."user_push_token";
CREATE POLICY "Enable select of user_push_token for owner only"
ON "public"."user_push_token"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)