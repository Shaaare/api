CREATE OR REPLACE TRIGGER retries_first_time_post_update_trigger
BEFORE UPDATE OF retries_first_time_post ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION retries_first_time_post_update_policy();