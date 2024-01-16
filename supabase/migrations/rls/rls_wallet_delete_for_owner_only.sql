DROP POLICY IF EXISTS "Enable delete of wallet for owner only" ON "public"."wallet";
CREATE POLICY "Enable delete of wallet for owner only"
ON "public"."wallet"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)