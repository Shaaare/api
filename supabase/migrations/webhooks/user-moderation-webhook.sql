DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_trigger 
        WHERE tgname = 'user_moderation_webhook'
    ) THEN
      CREATE TRIGGER user_moderation_webhook
      AFTER UPDATE OF "profile_pic" ON "public"."user"
      FOR EACH ROW 
      EXECUTE FUNCTION supabase_functions.http_request(
        'API_URL/functions/v1/moderation',
        'POST',
        '{"Content-type":"application/json"}',
        '{}',
        '5000'
      );
    END IF;
END$$;