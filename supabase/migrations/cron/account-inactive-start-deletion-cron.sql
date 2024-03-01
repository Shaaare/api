-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'account-inactive-start-deletion-job') THEN
        PERFORM cron.unschedule('account-inactive-start-deletion-job');
    END IF;
END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'account-inactive-start-deletion-job',
    '0 3 * * *',
    $$
        SELECT public.account_inactive_start_deletion();
    $$
);