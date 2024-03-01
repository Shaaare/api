CREATE OR REPLACE TRIGGER account_deletion_email_webhook
AFTER UPDATE OF "deletion_time" ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/account-deletion-email',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)