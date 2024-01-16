DROP POLICY IF EXISTS "Enable update of transaction for owner only" ON "public"."transaction";
CREATE POLICY "Enable update of transaction for owner only" 
ON "public"."transaction"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
