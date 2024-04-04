CREATE OR REPLACE VIEW safe_user_view AS
SELECT 
  u.id as id,
  u.display_name as display_name,
  u.profile_pic as profile_pic,
  u.presentation as presentation,
  u.settings as settings,
  k.status as kyc_status,
  w.address as wallet_address
FROM "public"."user" u
LEFT JOIN "public"."kyc" k ON u.id = k.user_id
LEFT JOIN "public"."wallet" w on u.id = w.user_id
;