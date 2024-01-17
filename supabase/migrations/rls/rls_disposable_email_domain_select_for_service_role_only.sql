DROP POLICY IF EXISTS "Enable select of disposable_email_domain for service_role only" ON "public"."disposable_email_domain";
CREATE POLICY "Enable select of disposable_email_domain for service_role only"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR SELECT
TO service_role
USING (true)