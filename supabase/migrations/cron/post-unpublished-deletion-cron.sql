-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'post-unpublished-deletion-job') THEN
        PERFORM cron.unschedule('post-unpublished-deletion-job');
    END IF;
END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'post-unpublished-deletion-job',
    '0 2 */3 * *',
    $$
        -- TODO:
    $$
);