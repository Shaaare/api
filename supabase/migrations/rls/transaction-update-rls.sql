DROP POLICY IF EXISTS "UPDATE" ON "public"."transaction";
CREATE POLICY "UPDATE" 
ON "public"."transaction"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (check_ob_step_all_done())
WITH CHECK (true)