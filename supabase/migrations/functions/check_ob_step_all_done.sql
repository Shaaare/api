CREATE OR REPLACE FUNCTION check_ob_step_all_done() RETURNS BOOLEAN AS $$
BEGIN
	RETURN EXISTS (
		SELECT id FROM "public"."user" 
			WHERE "public"."user".auth_id = auth.uid()
			AND ob_step = 'all_done'
	);
END;
$$ LANGUAGE plpgsql;