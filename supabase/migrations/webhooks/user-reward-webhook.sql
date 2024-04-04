CREATE OR REPLACE TRIGGER user_reward_webhook
AFTER UPDATE OF "has_user_approval" ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/reward',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)