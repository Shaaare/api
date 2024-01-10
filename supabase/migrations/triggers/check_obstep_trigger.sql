-- Create trigger fonction
CREATE OR REPLACE FUNCTION check_obstep_update() RETURNS trigger AS $$
DECLARE
    username public.obstep := 'username';
    dateOfBirth public.obstep := 'date of birth (dob)';
    selfie public.obstep := 'selfie';
    done public.obstep := 'done';
BEGIN
    -- Check cannot set null
    IF NEW."obStep" IS NULL THEN
        RAISE EXCEPTION '(0)You cannot update obStep. Step not respected.';
    END IF;

    -- Check null > username
    IF NEW."obStep" = username AND OLD."obStep" IS NOT NULL THEN
        RAISE EXCEPTION '(1)You cannot update obStep. Step not respected.';
    END IF;

    -- Check username > dateOfBirth
    IF NEW."obStep" = dateOfBirth AND (OLD."obStep" != username OR OLD."obStep" IS NULL) THEN
        RAISE EXCEPTION '(2)You cannot update obStep. Step not respected.';
    END IF;

    -- Check dateOfBirth > selfie
    IF NEW."obStep" = selfie AND (OLD."obStep" != dateOfBirth OR OLD."obStep" IS NULL) THEN
        RAISE EXCEPTION '(3)You cannot update obStep. Step not respected.';
    END IF;

    -- Check selfie > done
    IF NEW."obStep" = done AND (OLD."obStep" != selfie OR OLD."obStep" IS NULL) THEN
        RAISE EXCEPTION '(4)You cannot update obStep. Step not respected.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER check_obstep_update_trigger
BEFORE UPDATE OF obStep ON "public"."User"
FOR EACH ROW
EXECUTE FUNCTION check_obstep_update();