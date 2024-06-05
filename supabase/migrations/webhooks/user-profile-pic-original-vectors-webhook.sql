CREATE OR REPLACE TRIGGER user_profile_pic_original_vectors_webhook
AFTER UPDATE OF "profile_pic_original" ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/profile-pic-original-vectors',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)