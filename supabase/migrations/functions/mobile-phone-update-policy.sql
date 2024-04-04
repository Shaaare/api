CREATE OR REPLACE FUNCTION mobile_phone_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.mobile_phone <> OLD.mobile_phone AND CURRENT_USER != 'service_role' AND CURRENT_USER != 'postgres' THEN
        RAISE EXCEPTION 'You do not have permission to update mobile_phone.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
