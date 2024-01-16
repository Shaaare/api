DROP POLICY IF EXISTS "Enable delete of kyc for owner only" ON "public"."kyc";
CREATE POLICY "Enable delete of kyc for owner only"
ON "public"."kyc"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)