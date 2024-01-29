-- User cannot delete user_report
DROP POLICY IF EXISTS "DELETE" ON "public"."user_report";
CREATE POLICY "DELETE" 
ON "public"."user_report"
AS PERMISSIVE FOR DELETE
TO service_role
USING (check_ob_step_all_done())