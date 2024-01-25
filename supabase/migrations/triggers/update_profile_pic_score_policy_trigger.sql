CREATE OR REPLACE TRIGGER update_profile_pic_score_policy_trigger
BEFORE UPDATE OF profile_pic_score ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION update_profile_pic_score_policy();