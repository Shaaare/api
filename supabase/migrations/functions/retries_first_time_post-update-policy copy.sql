CREATE OR REPLACE FUNCTION retries_first_time_post_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.retries_first_time_post <> OLD.retries_first_time_post AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the retries_first_time_post.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
