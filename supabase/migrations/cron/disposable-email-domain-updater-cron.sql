-- Remove cron job if exist
DO $$
BEGIN
    -- Remove current cron jobs if exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'disposable-email-domain-updater-1st-job') THEN
        PERFORM cron.unschedule('disposable-email-domain-updater-1st-job');
    END IF;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'disposable-email-domain-updater-16th-job') THEN
        PERFORM cron.unschedule('disposable-email-domain-updater-16th-job');
    END IF;
END
$$;

-- Create cron job (pg_cron) on 1st of every month
SELECT cron.schedule (
    'disposable-email-domain-updater-1st-job',
    '0 0 1 * *',
    $$
        SELECT public.disposable_email_domain_updater_handler();
    $$
);

-- Create cron job (pg_cron) on 16th of every month
SELECT cron.schedule (
    'disposable-email-domain-updater-16th-job',
    '0 0 16 * *',
    $$
        SELECT public.disposable_email_domain_updater_handler();
    $$
);