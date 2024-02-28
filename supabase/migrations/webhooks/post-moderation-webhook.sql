CREATE OR REPLACE TRIGGER post_moderation_webhook
AFTER UPDATE OF "moderation" ON "public"."post"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/moderation',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)