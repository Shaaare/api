DROP POLICY IF EXISTS "DELETE" ON "public"."disposable_email_domain";
CREATE POLICY "DELETE"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR DELETE
TO service_role
USING (
	true
)