-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'reward-confirmation-job') THEN
        PERFORM cron.unschedule('reward-confirmation-job');
    END IF;
END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'reward-confirmation-job',
    '0 0 * * *',
    $$
    select net.http_post(
        url:='API_URL/functions/v1/reward-manual-confirmation',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_TOKEN"}'::jsonb,
        body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
    $$
);