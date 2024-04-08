DROP POLICY IF EXISTS "INSERT" ON "public"."post";
CREATE POLICY "INSERT"
ON "public"."post"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
  -- Check if the user post number has less than max_posts_per_day
  (SELECT "public"."user".max_posts_per_day > (
    -- Count user post created last 24 hours
    SELECT COUNT(*) FROM "public"."post"
    WHERE "post".user_id = (
      SELECT id
        FROM "public"."user"
        WHERE "public"."user".auth_id = auth.uid()
    )
    AND "public"."post".created_at >= now() - INTERVAL '24 hours'
  ) FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  -- User cannot create post for an other user
  AND user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  -- User ob_step must be 'all_done'
  AND check_ob_step_all_done()
)