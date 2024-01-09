CREATE VIEW user_safe_view AS
SELECT displayName, profilePic, presentation, mobilePhone, accountStatus
FROM public.User;