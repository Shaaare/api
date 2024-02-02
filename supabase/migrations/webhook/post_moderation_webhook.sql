CREATE OR REPLACE TRIGGER post_moderation_webhook
AFTER UPDATE OF "media_url" ON "public"."post"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'BASE_URL/functions/v1/moderation',
  'POST',
  '{"Content-type":"application/json"}',
  '{}',
  '1000'
)