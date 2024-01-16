DROP POLICY IF EXISTS "Enable update of wallet for owner only" ON "public"."wallet";
CREATE POLICY "Enable update of wallet for owner only"
ON "public"."wallet"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)