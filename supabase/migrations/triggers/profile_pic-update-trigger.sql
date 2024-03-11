CREATE OR REPLACE TRIGGER profile_pic_update_trigger
BEFORE UPDATE OF profile_pic ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION profile_pic_update_policy();