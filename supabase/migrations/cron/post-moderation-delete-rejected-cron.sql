-- Remove cron job if exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'post-moderation-delete-rejected') THEN
        PERFORM cron.unschedule('post-moderation-delete-rejected');
    END IF;

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'post-moderation-rejected-deletion-job') THEN
        PERFORM cron.unschedule('post-moderation-rejected-deletion-job');
    END IF;
END
$$;

-- Create cron job (pg_cron)
SELECT cron.schedule (
    'post-moderation-rejected-deletion-job',
    '0 */12 * * *',
    $$
        DELETE FROM "public"."post"
            WHERE (
                "public"."post"."moderation" = 'rejected' OR
                "public"."post"."moderation" = 'duplicate'
            )
            AND "public"."post"."updated_at" < NOW() - INTERVAL '1 hour'
    $$
);