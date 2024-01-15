DROP POLICY IF EXISTS "Enable delete of transaction for owner only" ON "public"."transaction";
CREATE POLICY "Enable delete of transaction for owner only" 
ON "public"."transaction"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)