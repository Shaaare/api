CREATE OR REPLACE TRIGGER max_posts_per_day_update_trigger
BEFORE UPDATE OF max_posts_per_day ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION max_posts_per_day_update_policy();