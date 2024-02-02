CREATE OR REPLACE TRIGGER user_notation_webhook
AFTER UPDATE OF "profile_pic_moderation" ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION supabase_functions.http_request(
  'BASE_URL/functions/v1/notation',
  'POST',
  '{"Content-type":"application/json"}',
  '{}',
  '1000'
)