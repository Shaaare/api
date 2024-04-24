CREATE OR REPLACE FUNCTION storage_clear_user_bucket_handler() RETURNS void AS $$
BEGIN
  PERFORM net.http_post(
    url:='API_URL/functions/v1/storage-clear-user-bucket',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}'::jsonb,
    body:=concat('{"time": "', now(), '"}')::jsonb
  ) as request_id;
END;  
$$ LANGUAGE plpgsql;