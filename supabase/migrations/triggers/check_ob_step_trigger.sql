CREATE OR REPLACE TRIGGER check_ob_step_update_trigger
BEFORE UPDATE OF ob_step ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION check_ob_step_update();