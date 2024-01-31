DROP POLICY IF EXISTS "DELETE" ON "public"."post";
CREATE POLICY "DELETE"
ON "public"."post"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
  AND ((current_timestamp - created_at) > INTERVAL '7 days' OR status = 'unpublished')
  AND check_ob_step_all_done()
)