-- Remove cron job if exist
DO $$
BEGIN
    -- Remove current cron job if exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-clear-user-bucket-job') THEN
        PERFORM cron.unschedule('storage-clear-user-bucket-job');
    END IF;

END
$$;

 --┌───────────── min (0 - 59)
 --│ ┌────────────── hour (0 - 23)
 --│ │ ┌─────────────── day of month (1 - 31) or last day of the month ($)
 --│ │ │ ┌──────────────── month (1 - 12)
 --│ │ │ │ ┌───────────────── { 0: Sunday, 1: Monday, 2: Tuesday, 3: Wednesday, 4: Thursday, 5: Friday, 6: Saturday }
 --│ │ │ │ │
 --0 3 * * 1 = 3:00 AM every Monday

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'storage-clear-user-bucket-job',
    '0 3 * * 1',
    $$
        SELECT public.storage_clear_user_bucket_handler();
    $$
);