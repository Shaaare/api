CREATE OR REPLACE FUNCTION account_deletion_loop() RETURNS void AS $$
DECLARE
  user_id_to_delete bigint;
BEGIN
  -- For each user id that has a deletion time older than 30 days
  FOR user_id_to_delete IN 
    SELECT id FROM public."user"
      WHERE deletion_time IS NOT NULL
      AND (mobile_phone IS NOT NULL OR email IS NOT NULL)
      AND deletion_time < CURRENT_TIMESTAMP - INTERVAL '30 days'
  LOOP
    -- Delete the user
    SELECT account_deletion(user_id_to_delete);
  END LOOP;
END;
$$ LANGUAGE plpgsql;