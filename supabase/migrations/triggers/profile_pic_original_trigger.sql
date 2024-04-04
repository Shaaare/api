CREATE OR REPLACE TRIGGER profile_pic_original_trigger
BEFORE UPDATE OF has_user_approval ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION profile_pic_original_policy();