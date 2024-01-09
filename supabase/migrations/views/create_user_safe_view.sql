CREATE VIEW UserSafeView AS
SELECT _id, displayName, profilePic, presentation, settings
FROM public.User;