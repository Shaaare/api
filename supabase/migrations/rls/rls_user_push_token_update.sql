DROP POLICY IF EXISTS "UPDATE" ON "public"."user_push_token";
CREATE POLICY "UPDATE"
ON "public"."user_push_token"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)