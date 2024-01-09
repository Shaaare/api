CREATE VIEW UserSafeView AS
SELECT _id, displayName, profilePic, presentation, mobilePhone, accountStatus
FROM public.User;