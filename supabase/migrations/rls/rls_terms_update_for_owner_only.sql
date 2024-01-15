DROP POLICY IF EXISTS "Enable update of terms for owner only" ON "public"."terms";
CREATE POLICY "Enable update of terms for owner only" 
ON "public"."terms"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
