-- Remove cron job if exist
DO $$
BEGIN
    -- Remove old cron job if exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'reward-confirmation-job') THEN
        PERFORM cron.unschedule('reward-confirmation-job');
    END IF;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'transaction-confirmation-job') THEN
        PERFORM cron.unschedule('transaction-confirmation-job');
    END IF;

    -- Remove current cron job if exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'transaction-retryer-job') THEN
        PERFORM cron.unschedule('transaction-retryer-job');
    END IF;

END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'transaction-retryer-job',
    '0 * * * *',
    $$
        SELECT public.transaction_retryer_handler();
    $$
);