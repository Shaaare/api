CREATE OR REPLACE TRIGGER user_folder_deletion_webhook
AFTER DELETE ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/storage-folder-deletion',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)