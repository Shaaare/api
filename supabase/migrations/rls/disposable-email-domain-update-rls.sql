DROP POLICY IF EXISTS "UPDATE" ON "public"."disposable_email_domain";
CREATE POLICY "UPDATE"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR UPDATE
TO service_role
USING (
	true
)
WITH CHECK (
	true
)