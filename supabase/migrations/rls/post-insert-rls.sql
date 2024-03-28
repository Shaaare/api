DROP POLICY IF EXISTS "INSERT" ON "public"."post";
CREATE POLICY "INSERT"
ON "public"."post"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
  -- Check if the user has less than 3 posts today
  SELECT (SELECT max_posts_per_day > (
    -- Here 3 must be greater than COUNT(*) = the count of posts created today
    SELECT COUNT(*) FROM "public"."post"
    WHERE "post".user_id = (
      SELECT id
        FROM "public"."user"
        WHERE "public"."user".auth_id = auth.uid()
    )
    AND "public"."post".created_at >= CURRENT_DATE
    AND "public"."post".created_at < (CURRENT_DATE + INTERVAL '1 day')
  ) FROM "public"."user" WHERE "public"."user".auth_id = auth.uid() LIMIT 1)
  AND check_ob_step_all_done()
)