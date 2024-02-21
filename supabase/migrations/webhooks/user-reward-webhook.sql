DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_trigger 
        WHERE tgname = 'user_reward_webhook'
    ) THEN
      CREATE TRIGGER user_reward_webhook
      AFTER UPDATE OF "has_user_approval" ON "public"."user"
      FOR EACH ROW 
      EXECUTE FUNCTION supabase_functions.http_request(
        'API_URL/functions/v1/reward',
        'POST',
        '{"Content-type":"application/json"}',
        '{}',
        '5000'
      );
    END IF;
END$$;