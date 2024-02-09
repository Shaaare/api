DROP TRIGGER IF EXISTS check_ob_step_update_trigger ON "public"."user";
CREATE OR REPLACE TRIGGER dev_check_ob_step_update_trigger
BEFORE UPDATE OF ob_step ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION dev_ob_step_update_policy();