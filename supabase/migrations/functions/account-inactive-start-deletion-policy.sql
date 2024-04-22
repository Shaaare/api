CREATE OR REPLACE FUNCTION account_inactive_start_deletion() RETURNS BOOLEAN AS $$
BEGIN
  UPDATE public.user
    SET "deletion_time" = CURRENT_TIMESTAMP,
    "deletion_reason"[0] = 'user inactive',
    "account_status" = 'deleted'
    FROM auth.users a
    WHERE "auth_id" = a."id"
    AND "deletion_time" IS NULL
    AND a."last_sign_in_at" <= CURRENT_TIMESTAMP - INTERVAL '2 years';
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE '%', SQLERRM;
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql;