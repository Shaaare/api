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
    '0 * * * *',
    $$
        SELECT public.reward_confirmation_handler();
    $$
);