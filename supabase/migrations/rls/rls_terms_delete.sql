DROP POLICY IF EXISTS "DELETE" ON "public"."terms";
CREATE POLICY "DELETE" 
ON "public"."terms"
AS PERMISSIVE FOR DELETE
TO authenticated
USING (
  user_id = (SELECT id FROM "public"."user" WHERE "public"."user".auth_id = auth.uid())
)