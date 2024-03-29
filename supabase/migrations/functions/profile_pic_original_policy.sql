CREATE OR REPLACE FUNCTION profile_pic_original_policy() RETURNS trigger AS $$
BEGIN
  IF NEW.has_user_approval = TRUE AND OLD.profile_pic_original IS NULL THEN
    NEW.profile_pic_original = NEW.profile_pic;
    NEW.profile_pic_score_original = NEW.profile_pic_score;
  END IF;

  RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
