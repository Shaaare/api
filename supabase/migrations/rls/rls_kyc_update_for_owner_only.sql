DROP POLICY IF EXISTS "Enable update of kyc for owner only" ON "public"."kyc";
CREATE POLICY "Enable update of kyc for owner only"
ON "public"."kyc"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)
WITH CHECK (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)