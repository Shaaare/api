DROP POLICY IF EXISTS "Enable update of disposable_email_domain for service_role only" ON "public"."disposable_email_domain";
CREATE POLICY "Enable update of disposable_email_domain for service_role only"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (true)
WITH CHECK (true)