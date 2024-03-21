CREATE OR REPLACE FUNCTION retries_profile_pic_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.retries_profile_pic <> OLD.retries_profile_pic AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the retries_profile_pic.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
