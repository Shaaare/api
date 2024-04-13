CREATE OR REPLACE FUNCTION disposable_email_domain_updater_handler() RETURNS void AS $$
BEGIN
  PERFORM net.http_post(
    url:='API_URL/functions/v1/disposable-email-domain-updater',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}'::jsonb,
    body:=concat('{"time": "', now(), '"}')::jsonb
  ) as request_id;
END;  
$$ LANGUAGE plpgsql;