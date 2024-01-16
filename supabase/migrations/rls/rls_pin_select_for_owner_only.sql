DROP POLICY IF EXISTS "Enable select of pin for authenticated users only" ON "public"."pin";
CREATE POLICY "Enable select of pin for authenticated users only"
ON "public"."pin"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)