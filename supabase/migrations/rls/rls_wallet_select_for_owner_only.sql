DROP POLICY IF EXISTS "Enable select of wallet for owner only" ON "public"."wallet";
CREATE POLICY "Enable select of wallet for owner only"
ON "public"."wallet"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)