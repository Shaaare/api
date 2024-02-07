select cron.schedule (
    'every-12-hours-post-rejected-deletion',
    '0 */12 * * *',
    $$ delete from "public"."post" where "public"."post"."moderation" = 'rejected' $$
);