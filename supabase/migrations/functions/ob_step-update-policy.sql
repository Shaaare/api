CREATE OR REPLACE FUNCTION ob_step_update_policy() RETURNS trigger AS $$
BEGIN
    -- Check dob
    IF NEW."ob_step" = 'dob' AND NEW."username" IS NULL THEN RAISE EXCEPTION 'You cannot move forward without filling in the required information.';
    END IF;

    -- Check profile_pic
    IF NEW."ob_step" = 'profile_pic' AND NEW."birthdate" IS NULL THEN RAISE EXCEPTION 'You cannot move forward without filling in the required information.';
    END IF;

    -- Check kyc
    IF NEW."ob_step" = 'kyc' AND NEW."profile_pic" IS NULL THEN RAISE EXCEPTION 'You cannot move forward without filling in the required information.';
    END IF;

    -- Check share
    IF NEW."ob_step" = 'share' AND OLD."ob_step" != 'kyc' THEN RAISE EXCEPTION 'You cannot move forward without filling in the required information.';
    END IF;

    -- Check all_done
    IF NEW."ob_step" = 'all_done' AND OLD."ob_step" != 'share' THEN RAISE EXCEPTION 'You cannot move forward without filling in the required information.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;