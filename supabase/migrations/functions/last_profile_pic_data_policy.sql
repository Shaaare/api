CREATE OR REPLACE FUNCTION last_profile_pic_data_policy() RETURNS trigger AS $$
BEGIN
  IF NEW.has_user_approval = TRUE THEN
    NEW.last_profile_pic_data := jsonb_build_object(
      'profile_pic', NEW.profile_pic,
      'profile_pic_score', NEW.profile_pic_score,
      'profile_pic_moderation', NEW.profile_pic_moderation,
      'profile_pic_updated_at', NEW.profile_pic_updated_at,
      'scoring_reason', NEW.scoring_reason,
      'analysis_response', NEW.analysis_response,
      'scoring_response', NEW.scoring_response,
      'has_user_approval', NEW.has_user_approval
    );
  END IF;

  RETURN NEW;
END;  
$$ LANGUAGE plpgsql;
