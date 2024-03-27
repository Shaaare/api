CREATE OR REPLACE FUNCTION ob_step_update_policy() RETURNS trigger AS $$
BEGIN
    -- Check cannot set null
    IF NEW."ob_step" IS NULL THEN
        RAISE EXCEPTION 'You cannot update ob_step with NULL. Step not respected.';
    END IF;

    -- Check null > username
    IF NEW."ob_step" = 'username' AND OLD."ob_step" IS NOT NULL THEN
        RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    -- Check username > dob
    IF NEW."ob_step" = 'dob' AND (
        OLD."ob_step" != 'username' OR
        OLD."ob_step" IS NULL OR
        NEW."username" IS NULL
    ) THEN RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    -- Check dob > profile_pic
    IF NEW."ob_step" = 'profile_pic' AND (
        OLD."ob_step" != 'dob' OR
        OLD."ob_step" IS NULL OR
        NEW."birthdate" IS NULL
    ) THEN RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    -- Check profile_pic > kyc
    IF NEW."ob_step" = 'kyc' AND (
        OLD."ob_step" != 'profile_pic' OR
        OLD."ob_step" IS NULL OR
        NEW."profile_pic" IS NULL
    ) THEN RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    -- Check kyc > share
    IF NEW."ob_step" = 'share' AND (
        OLD."ob_step" != 'kyc' OR
        OLD."ob_step" IS NULL
    ) THEN RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    -- Check share > all_done
    IF NEW."ob_step" = 'all_done' AND (
        OLD."ob_step" != 'share' OR
        OLD."ob_step" IS NULL
    ) THEN RAISE EXCEPTION 'You cannot update ob_step from % to %. Step not respected.', OLD."ob_step", NEW."ob_step";
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;