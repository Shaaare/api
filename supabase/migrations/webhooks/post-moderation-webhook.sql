

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_trigger 
        WHERE tgname = 'post_moderation_webhook'
    ) THEN
      CREATE TRIGGER post_moderation_webhook
      AFTER UPDATE OF "media_url" ON "public"."post"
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