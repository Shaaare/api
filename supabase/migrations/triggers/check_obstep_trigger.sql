-- Create trigger fonction
CREATE OR REPLACE FUNCTION check_ob_step_update() RETURNS trigger AS $$
DECLARE
    username public.user_ob_step := 'username';
    dob public.user_ob_step := 'dob';
    selfie public.user_ob_step := 'selfie';
    done public.user_ob_step := 'done';
BEGIN
    -- Check cannot set null
    IF NEW."ob_step" IS NULL THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check null > username
    IF NEW."ob_step" = username AND OLD."ob_step" IS NOT NULL THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check username > dob
    IF NEW."ob_step" = dob AND (OLD."ob_step" != username OR OLD."obStep" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check dob > selfie
    IF NEW."ob_step" = selfie AND (OLD."ob_step" != dob OR OLD."obStep" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check selfie > done
    IF NEW."ob_step" = done AND (OLD."ob_step" != selfie OR OLD."ob_step" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE OR REPLACE TRIGGER check_ob_step_update_trigger
BEFORE UPDATE OF ob_step ON "public"."user"
FOR EACH ROW
EXECUTE FUNCTION check_ob_step_update();