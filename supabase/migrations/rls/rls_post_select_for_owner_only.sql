DROP POLICY IF EXISTS "Enable select of post for authenticated users only" ON "public"."post";
CREATE POLICY "Enable select of post for authenticated users only"
ON "public"."post"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)