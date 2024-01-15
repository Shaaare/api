DROP POLICY IF EXISTS "Enable update of post for owner only" ON "public"."post";
CREATE POLICY "Enable update of post for owner only"
ON "public"."post"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)