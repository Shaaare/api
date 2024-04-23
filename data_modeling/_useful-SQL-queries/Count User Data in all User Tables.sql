WITH user_id_value AS (
    SELECT 2 AS user_id  -- Define the user ID here
)
SELECT 'user' AS table_name, COUNT(*) AS count FROM public.user, user_id_value WHERE public.user.id = user_id_value.user_id
UNION ALL
SELECT 'kyc' AS table_name, COUNT(*) AS count FROM public.kyc, user_id_value WHERE public.kyc.user_id = user_id_value.user_id
UNION ALL
SELECT 'pin' AS table_name, COUNT(*) AS count FROM public.pin, user_id_value WHERE public.pin.user_id = user_id_value.user_id
UNION ALL
SELECT 'post' AS table_name, COUNT(*) AS count FROM public.post, user_id_value WHERE public.post.user_id = user_id_value.user_id
UNION ALL
SELECT 'terms' AS table_name, COUNT(*) AS count FROM public.terms, user_id_value WHERE public.terms.user_id = user_id_value.user_id
UNION ALL
SELECT 'transaction' AS table_name, COUNT(*) AS count FROM public.transaction, user_id_value WHERE public.transaction.user_id = user_id_value.user_id
UNION ALL
SELECT 'user_push_token' AS table_name, COUNT(*) AS count FROM public.user_push_token, user_id_value WHERE public.user_push_token.user_id = user_id_value.user_id
UNION ALL
SELECT 'user_report' AS table_name, COUNT(*) AS count FROM public.user_report, user_id_value WHERE public.user_report.user_id = user_id_value.user_id
UNION ALL
SELECT 'wallet' AS table_name, COUNT(*) AS count FROM public.wallet, user_id_value WHERE public.wallet.user_id = user_id_value.user_id
UNION ALL
SELECT 'media_vector' AS table_name, COUNT(*) AS count FROM public.media_vector, user_id_value WHERE public.media_vector.user_id = user_id_value.user_id;