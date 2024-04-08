DROP POLICY IF EXISTS "UPDATE" ON "public"."wallet";
CREATE POLICY "UPDATE"
ON "public"."wallet"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  AND check_ob_step_all_done()
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)