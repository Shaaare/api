DROP POLICY IF EXISTS "INSERT" ON "public"."user_push_token";
CREATE POLICY "INSERT"
ON "public"."user_push_token"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
	user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)