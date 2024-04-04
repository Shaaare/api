DROP POLICY IF EXISTS "SELECT" ON "public"."transaction";
CREATE POLICY "SELECT" 
ON "public"."transaction"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  (
    "public"."transaction"."user_id" = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
    OR "public"."transaction"."type" = 'donation'
  )
  AND check_ob_step_all_done()
)