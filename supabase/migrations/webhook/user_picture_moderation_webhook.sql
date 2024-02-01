CREATE OR REPLACE TRIGGER user_picture_moderation_webhook
AFTER UPDATE OF "profile_pic" ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'BASE_URL/functions/v1/moderation',
  'POST',
  '{"Content-type":"application/json"}',
  '{}',
  '1000'
)