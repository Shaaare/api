DROP POLICY IF EXISTS "Enable delete of user_push_token for owner only" ON "public"."user_push_token";
CREATE POLICY "Enable delete of user_push_token for owner only"
ON "public"."user_push_token"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)