DROP POLICY IF EXISTS "Enable delete of pin for owner only" ON "public"."pin";
CREATE POLICY "Enable delete of pin for owner only"
ON "public"."pin"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)