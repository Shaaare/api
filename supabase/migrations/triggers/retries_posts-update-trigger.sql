CREATE OR REPLACE TRIGGER retries_posts_update_trigger
BEFORE UPDATE OF retries_posts ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION retries_posts_update_policy();