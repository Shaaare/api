CREATE OR REPLACE TRIGGER last_profile_pic_data_trigger
BEFORE UPDATE OF has_user_approval ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION last_profile_pic_data_policy();