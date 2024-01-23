DROP POLICY IF EXISTS "Enable delete of transaction for owner only" ON "public"."transaction";
CREATE POLICY "Enable delete of transaction for owner only" 
ON "public"."transaction"
AS PERMISSIVE FOR DELETE
TO service_role
USING (true)