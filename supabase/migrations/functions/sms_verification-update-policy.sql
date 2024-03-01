CREATE OR REPLACE FUNCTION sms_verification_update_policy() RETURNS trigger AS $$
BEGIN
    IF NEW.sms_verification <> OLD.sms_verification AND CURRENT_USER != 'service_role' AND CURRENT_USER != 'postgres' THEN
        RAISE EXCEPTION 'You do not have permission to update sms_verification.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
