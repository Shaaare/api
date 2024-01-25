CREATE OR REPLACE FUNCTION score_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.score <> OLD.score AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the score.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
