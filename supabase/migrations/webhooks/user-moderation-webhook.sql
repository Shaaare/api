CREATE OR REPLACE TRIGGER user_moderation_webhook
AFTER UPDATE OF "profile_pic_moderation" ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/moderation',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)