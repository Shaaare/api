CREATE OR REPLACE FUNCTION retries_first_time_profile_pic_update_policy() RETURNS trigger AS $$
BEGIN
    IF OLD.mobile_phone IN (
        '+33600000000',
        '+33611111111',
        '+33622222222',
        '+33633333333',
        '+33644444444',
        '+33655555555',
        '+33666666666',
        '+33677777777',
        '+33688888888',
        '+33699999999'
    ) THEN
        RETURN NEW;
    END IF;
    
    IF NEW.retries_first_time_profile_pic <> OLD.retries_first_time_profile_pic AND CURRENT_USER != 'service_role' THEN
        RAISE EXCEPTION 'You do not have permission to update the retries_first_time_profile_pic.';
    END IF;
    RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
