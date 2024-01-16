DROP POLICY IF EXISTS "Enable insert of disposable_email_domain for service_role only" ON "public"."disposable_email_domain";
CREATE POLICY "Enable insert of disposable_email_domain for service_role only"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (true)