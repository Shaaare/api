CREATE OR REPLACE FUNCTION profile_pic_score_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.profile_pic_score <> OLD.profile_pic_score AND CURRENT_USER != 'service_role' AND CURRENT_USER != 'postgres' THEN
        RAISE EXCEPTION 'You do not have permission to update the profile picture score.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
