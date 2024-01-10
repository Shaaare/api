-- Create trigger fonction
CREATE OR REPLACE FUNCTION check_obstep_update() RETURNS trigger AS $$
DECLARE
    username varchar := 'username';
    dateOfBirth varchar := 'date of birth (dob)';
    selfie varchar := 'selfie';
    done varchar := 'done';
BEGIN
    -- Check null > username
    IF NEW.obStep = username AND OLD.obStep IS NOT NULL THEN
        RAISE EXCEPTION 'You cannot update obStep. Step not respected.';
    END IF;

    -- Check username > dateOfBirth
    IF NEW.obStep = dateOfBirth AND OLD.obStep != username THEN
        RAISE EXCEPTION 'You cannot update obStep. Step not respected.';
    END IF;

    -- Check dateOfBirth > selfie
    IF NEW.obStep = selfie AND OLD.obStep != dateOfBirth THEN
        RAISE EXCEPTION 'You cannot update obStep. Step not respected.';
    END IF;

    -- Check selfie > done
    IF OLD.obStep = done AND OLD.obStep != selfie THEN
        RAISE EXCEPTION 'You cannot update obStep. Step not respected.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER check_obstep_update_trigger
BEFORE UPDATE OF obStep ON "public"."User"
FOR EACH ROW
EXECUTE FUNCTION check_obstep_update();