DROP POLICY IF EXISTS "SELECT" ON "public"."disposable_email_domain";
CREATE POLICY "SELECT"
ON "public"."disposable_email_domain"
AS PERMISSIVE FOR SELECT
TO authenticated
USING(
  true
)