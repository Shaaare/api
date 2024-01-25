DROP POLICY IF EXISTS "SELECT" ON "public"."user_push_token";
CREATE POLICY "SELECT"
ON "public"."user_push_token"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)