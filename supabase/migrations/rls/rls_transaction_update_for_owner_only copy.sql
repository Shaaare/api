DROP POLICY IF EXISTS "Enable update of transaction for owner only" ON "public"."transaction";
CREATE POLICY "Enable update of transaction for owner only" 
ON "public"."transaction"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (true)
WITH CHECK (true)