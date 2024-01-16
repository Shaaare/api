DROP POLICY IF EXISTS "Enable update of pin for owner only" ON "public"."pin";
CREATE POLICY "Enable update of pin for owner only"
ON "public"."pin"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)