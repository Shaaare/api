DROP POLICY IF EXISTS "Enable select of kyc for authenticated users only" ON "public"."kyc";
CREATE POLICY "Enable select of kyc for authenticated users only"
ON "public"."kyc"
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)