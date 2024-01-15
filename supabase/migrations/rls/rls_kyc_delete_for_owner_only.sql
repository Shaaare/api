CREATE OR REPLACE POLICY "Enable delete for owner only"
ON "public"."kyc"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (user_id = SELECT id FROM user WHERE auth_id = auth.uid())