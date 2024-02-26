CREATE OR REPLACE FUNCTION account_deletion() RETURNS void AS $$
DECLARE
  user_id_to_delete bigint;
  user_auth_id_to_delete uuid;
BEGIN
  -- For each user id that has a deletion time older than 30 days
  FOR user_id_to_delete IN 
      SELECT id FROM public."user"
      WHERE deletion_time IS NOT NULL AND deletion_time < CURRENT_TIMESTAMP - INTERVAL '30 days'
  LOOP
    -- Start SQL transaction
    BEGIN
      -- Get user auth_id
      SELECT auth_id INTO user_auth_id_to_delete FROM public."user" WHERE id = user_id_to_delete;

      -- Delete user posts
      DELETE FROM public.post WHERE user_id = user_id_to_delete;

      -- Delete user wallet
      DELETE FROM public.wallet WHERE user_id = user_id_to_delete;

      -- Delete user kyc
      DELETE FROM public.kyc WHERE user_id = user_id_to_delete;

      -- Delete user terms
      DELETE FROM public.terms WHERE user_id = user_id_to_delete;

      -- Delete user pin
      DELETE FROM public.pin WHERE user_id = user_id_to_delete;

      -- Delete user push token
      DELETE FROM public.user_push_token WHERE user_id = user_id_to_delete;

      -- Delete user
      DELETE FROM public."user" WHERE id = user_id_to_delete;

      -- Delete auth user
      DELETE FROM auth.users WHERE id = user_auth_id_to_delete;
      
      COMMIT;
    EXCEPTION WHEN OTHERS THEN
        -- Rollback SQL transaction
        ROLLBACK;
    END;
  END LOOP;
END;
$$ LANGUAGE plpgsql;