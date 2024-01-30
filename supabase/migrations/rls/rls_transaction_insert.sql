DROP POLICY IF EXISTS "INSERT" ON "public"."transaction";
CREATE POLICY "INSERT" 
ON "public"."transaction"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (check_ob_step_all_done())