CREATE POLICY "update score" ON "public"."post"
AS PERMISSIVE FOR INSERT
TO service_role

WITH CHECK (true)