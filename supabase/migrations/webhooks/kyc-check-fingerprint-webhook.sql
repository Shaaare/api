CREATE OR REPLACE TRIGGER kyc_check_fingerprint_webhook
AFTER UPDATE ON "public"."user"
FOR EACH ROW 
EXECUTE FUNCTION supabase_functions.http_request(
  'API_URL/functions/v1/kyc-check-fingerprint',
  'POST',
  '{"Content-type":"application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}',
  '{}',
  '5000'
)