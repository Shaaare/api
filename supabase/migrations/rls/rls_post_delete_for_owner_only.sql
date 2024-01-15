DROP POLICY IF EXISTS "Enable delete of post for owner only" ON "public"."post";
CREATE POLICY "Enable delete of post for owner only"
ON "public"."post"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)