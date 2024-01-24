DROP POLICY IF EXISTS "SELECT" ON "public"."pin";
CREATE POLICY "SELECT"
ON "public"."pin"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)