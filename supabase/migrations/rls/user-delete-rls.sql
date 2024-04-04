DROP POLICY IF EXISTS "DELETE" ON "public"."user";
CREATE POLICY "DELETE"
ON "public"."user"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (auth.uid() = auth_id)