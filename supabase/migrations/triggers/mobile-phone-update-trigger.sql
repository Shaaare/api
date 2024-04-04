CREATE OR REPLACE TRIGGER mobile_phone_update_trigger
BEFORE UPDATE OF mobile_phone ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION mobile_phone_update_policy();