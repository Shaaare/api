-- Remove cron job if exist
DO $$
BEGIN
    /** Remove current cron job if exist */
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'disposable-email-domain-updater-job') THEN
        PERFORM cron.unschedule('disposable-email-domain-updater-job');
    END IF;

END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'disposable-email-domain-updater-job',
    '10/* * * * *',
    $$
        SELECT public.disposable_email_domain_updater_handler();
    $$
);