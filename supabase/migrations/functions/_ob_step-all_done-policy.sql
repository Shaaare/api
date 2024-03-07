CREATE OR REPLACE FUNCTION check_ob_step_all_done() RETURNS BOOLEAN AS $$
BEGIN
  IF EXISTS (
    SELECT id FROM "public"."user"
    WHERE "public"."user".auth_id = auth.uid()
    AND "public"."user".mobile_phone IN (
      '+33600000000', '+33611111111', '+33622222222',
      '+33633333333', '+33644444444', '+33655555555',
      '+33666666666', '+33677777777', '+33688888888',
      '+33699999999'
    ) LIMIT 1
	) THEN
			RETURN TRUE;
	END IF;

	RETURN EXISTS (
		SELECT id FROM "public"."user" 
			WHERE "public"."user".auth_id = auth.uid()
			AND ob_step = 'all_done'
	);
END;
$$ LANGUAGE plpgsql;