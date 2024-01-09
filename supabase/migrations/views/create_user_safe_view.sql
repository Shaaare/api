CREATE VIEW UserSafeView AS
SELECT displayName, profilePic, presentation, mobilePhone, accountStatus
FROM public.User;