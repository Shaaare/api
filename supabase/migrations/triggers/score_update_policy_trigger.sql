CREATE OR REPLACE TRIGGER score_update_policy_trigger;
BEFORE UPDATE OF score ON "public"."post"
FOR EACH ROW
EXECUTE FUNCTION score_update_policy();