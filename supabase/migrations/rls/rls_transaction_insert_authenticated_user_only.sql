DROP POLICY IF EXISTS "Enable insert of transaction for authenticated users only" ON "public"."transaction";
CREATE POLICY "Enable insert of transaction for authenticated users only" 
ON "public"."transaction"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (true)