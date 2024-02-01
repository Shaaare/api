CREATE OR REPLACE TRIGGER user_picture_reward_webhook
AFTER UPDATE OF "has_user_approval" ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'BASE_URL/functions/v1/reward',
  'POST',
  '{"Content-type":"application/json"}',
  '{}',
  '1000'
)