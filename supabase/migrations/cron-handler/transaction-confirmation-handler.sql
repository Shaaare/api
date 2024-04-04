CREATE OR REPLACE FUNCTION transaction_confirmation_handler() RETURNS void AS $$
BEGIN
  PERFORM net.http_post(
    url:='API_URL/functions/v1/transaction-manual-confirmation',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}'::jsonb,
    body:=concat('{"time": "', now(), '"}')::jsonb
  ) as request_id;
END;  
$$ LANGUAGE plpgsql;