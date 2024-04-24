-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'post-unpublished-deletion-monday-job') THEN
        PERFORM cron.unschedule('post-unpublished-deletion-monday-job');
    END IF;

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'post-unpublished-deletion-thursday-job') THEN
        PERFORM cron.unschedule('post-unpublished-deletion-thursday-job');
    END IF;

END
$$;

 -- ┌───────────── min (0 - 59)
 -- │ ┌────────────── hour (0 - 23)
 -- │ │ ┌─────────────── day of month (1 - 31) or last day of the month ($)
 -- │ │ │ ┌──────────────── month (1 - 12)
 -- │ │ │ │ ┌───────────────── { 0: Sunday, 1: Monday, 2: Tuesday, 3: Wednesday, 4: Thursday, 5: Friday, 6: Saturday }
 -- │ │ │ │ │
 --30 2 * * 1 = At 02:30 on Monday.
 --30 2 * * 4 = At 02:30 on Thursday.

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'post-unpublished-deletion-monday-job',
    '0 2 * * 1',
    $$
        DELETE FROM "public"."post"
            WHERE (
                "public"."post"."status" = 'unpublished'
            )
            AND "public"."post"."updated_at" < NOW() - INTERVAL '72 hour'
    $$
);

SELECT cron.schedule (
    'post-unpublished-deletion-thursday-job',
    '0 2 * * 4',
    $$
        DELETE FROM "public"."post"
            WHERE (
                "public"."post"."status" = 'unpublished'
            )
            AND "public"."post"."updated_at" < NOW() - INTERVAL '72 hour'
    $$
);