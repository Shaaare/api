DROP POLICY IF EXISTS "Enable delete of disposable_email_domain for service_role only" ON "public"."disposable_email_domain";
CREATE POLICY "Enable delete of disposable_email_domain for service_role only"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR DELETE
TO service_role
USING (true)