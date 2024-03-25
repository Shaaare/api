CREATE OR REPLACE TRIGGER retries_first_time_profile_pic_update_trigger
BEFORE UPDATE OF retries_first_time_profile_pic ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION retries_first_time_profile_pic_update_policy();