CREATE OR REPLACE FUNCTION profile_pic_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.profile_pic <> OLD.profile_pic
        AND CURRENT_USER != 'service_role'
        AND CURRENT_USER != 'postgres'
        AND OLD.profile_pic_updated_at < CURRENT_TIMESTAMP - INTERVAL '7 days'
    THEN
        RAISE EXCEPTION 'Your profile picture less than 7 days old.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
