-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'account-deletion-job') THEN
        PERFORM cron.unschedule('account-deletion-job');
    END IF;
END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'account-deletion-job',
    '30 3 * * *',
    $$
        SELECT public.account_deletion_loop();
    $$
);