DROP POLICY IF EXISTS "Enable select of transaction for owner only" ON "public"."transaction";
CREATE POLICY "Enable select of transaction for owner only" 
ON "public"."transaction"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)