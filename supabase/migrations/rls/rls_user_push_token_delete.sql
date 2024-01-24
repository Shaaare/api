DROP POLICY IF EXISTS "DELETE" ON "public"."user_push_token";
CREATE POLICY "DELETE"
ON "public"."user_push_token"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)