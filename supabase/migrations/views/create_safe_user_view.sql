CREATE OR REPLACE VIEW safe_user_view AS
SELECT _id, display_name, profile_pic, presentation, settings
FROM "public"."user";