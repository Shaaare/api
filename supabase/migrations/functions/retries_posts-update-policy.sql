CREATE OR REPLACE FUNCTION retries_posts_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.retries_posts <> OLD.retries_posts AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the retries_posts.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
