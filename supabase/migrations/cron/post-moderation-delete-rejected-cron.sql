SELECT cron.unschedule('post-moderation-delete-rejected')
SELECT cron.schedule (
    'post-moderation-delete-rejected',
    '0 */12 * * *',
    $$
        DELETE FROM "public"."post"
            WHERE "public"."post"."moderation" = 'rejected'
            AND "public"."post"."updated_at" < NOW() - INTERVAL '1 hour'
    $$
);