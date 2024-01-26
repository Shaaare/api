DROP POLICY IF EXISTS "DELETE" ON "public"."transaction";
CREATE POLICY "DELETE" 
ON "public"."transaction"
AS PERMISSIVE FOR DELETE
TO service_role
USING (check_ob_step_all_done())