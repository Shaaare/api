DROP POLICY IF EXISTS "INSERT" ON "public"."terms";
CREATE POLICY "INSERT"
ON "public"."terms"
AS PERMISSIVE FOR INSERT
TO authenticated
WITH CHECK (
	user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)