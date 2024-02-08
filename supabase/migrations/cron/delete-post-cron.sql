DELECT cron.unschedule('every-12-hours-post-rejected-deletion')
DELECT cron.schedule (
    'every-12-hours-post-rejected-deletion',
    '0 */12 * * *',
    $$
        DELETE FROM "public"."post"
            WHERE "public"."post"."moderation" = 'rejected'
            AND "public"."post"."moderated_at" < NOW() - INTERVAL '1 hour'
    $$
);