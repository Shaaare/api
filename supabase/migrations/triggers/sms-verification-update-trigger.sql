CREATE OR REPLACE TRIGGER sms_verification_update_trigger
BEFORE UPDATE OF sms_verification ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION sms_verification_update_policy();