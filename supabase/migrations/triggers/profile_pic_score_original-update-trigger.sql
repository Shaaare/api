CREATE OR REPLACE TRIGGER profile_pic_score_original_update_trigger
BEFORE UPDATE OF profile_pic_score_original_update_trigger ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION profile_pic_score_original_update_policy();