CREATE OR REPLACE TRIGGER post_notation_webhook
AFTER UPDATE OF "moderation" ON "public"."post"
FOR EACH ROW
EXECUTE FUNCTION supabase_functions.http_request(
  'BASE_URL/functions/v1/notation',
  'POST',
  '{"Content-type":"application/json"}',
  '{}',
  '1000'
)