DROP POLICY IF EXISTS "SELECT" ON "public"."terms";
CREATE POLICY "SELECT" 
ON "public"."terms"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)