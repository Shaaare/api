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
    IF NEW."ob_step" = dob AND (OLD."ob_step" != username OR OLD."obStep" IS NULL OR OLD."username" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check dob > profile_pic
    IF NEW."ob_step" = profile_pic AND (OLD."ob_step" != dob OR OLD."obStep" IS NULL OR OLD."birthdate" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    -- Check profile_pic > share
    IF NEW."ob_step" = share AND (OLD."ob_step" != profile_pic OR OLD."ob_step" IS NULL OR OLD."profile_pic" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;
    
    -- Check share > kyc
    IF NEW."ob_step" = kyc AND (OLD."ob_step" != share OR OLD."ob_step" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;
   
    -- Check kyc > done
    IF NEW."ob_step" = done AND (OLD."ob_step" != kyc OR OLD."ob_step" IS NULL) THEN
        RAISE EXCEPTION 'You cannot update ob_step. Step not respected.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;