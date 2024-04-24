-- Remove cron job if exist
DO $$
BEGIN
    -- Remove current cron job if exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-clear-post-bucket-job') THEN
        PERFORM cron.unschedule('storage-clear-post-bucket-job');
    END IF;

END
$$;

 --┌───────────── min (0 - 59)
 --│  ┌────────────── hour (0 - 23)
 --│  │ ┌─────────────── day of month (1 - 31) or last day of the month ($)
 --│  │ │ ┌──────────────── month (1 - 12)
 --│  │ │ │ ┌───────────────── day of week (0 - 6) { 0: Sunday, 1: Monday, 2: Tuesday, 3: Wednesday, 4: Thursday, 5: Friday, 6: Saturday }
 --│  │ │ │ │
 --30 3 * * 1 = 3:30 AM every Monday

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'storage-clear-post-bucket-job',
    '30 3 * * 1',
    $$
        SELECT public.storage_clear_post_bucket_handler();
    $$
);