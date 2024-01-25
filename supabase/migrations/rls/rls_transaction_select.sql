DROP POLICY IF EXISTS "SELECT" ON "public"."transaction";
CREATE POLICY "SELECT" 
ON "public"."transaction"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)