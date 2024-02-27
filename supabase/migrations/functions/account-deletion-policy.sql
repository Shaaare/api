CREATE OR REPLACE FUNCTION account_deletion(user_id_to_delete bigint) RETURNS void AS $$
BEGIN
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

  -- Delete auth user
  DELETE FROM auth.users WHERE id = (SELECT auth_id FROM public."user" WHERE id = user_id_to_delete);

  -- Anonimize user
  UPDATE public."user"
    SET birthdate = null,
      display_name = null,
      email = null,
      full_name = null,
      mobile_phone = null,
      presentation = null,
      profile_pic = null,
      profile_pic_original = null,
      username = null
    WHERE id = user_id_to_delete;
END;
$$ LANGUAGE plpgsql;