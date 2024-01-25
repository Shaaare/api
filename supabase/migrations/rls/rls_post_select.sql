DROP POLICY IF EXISTS "SELECT" ON "public"."post";
CREATE POLICY "SELECT"
ON "public"."post"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)