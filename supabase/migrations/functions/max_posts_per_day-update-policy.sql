CREATE OR REPLACE FUNCTION max_posts_per_day_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.max_posts_per_day <> OLD.max_posts_per_day AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the max_posts_per_day.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
