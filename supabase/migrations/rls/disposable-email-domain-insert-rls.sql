DROP POLICY IF EXISTS "INSERT" ON "public"."disposable_email_domain";
CREATE POLICY "INSERT"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR INSERT
TO service_role
WITH CHECK (
	true
)