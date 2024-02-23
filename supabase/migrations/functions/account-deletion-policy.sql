CREATE OR REPLACE FUNCTION account_inactive_start_deletion() RETURNS void AS $$
DECLARE
  user_id_to_delete bigint;
BEGIN
  FOR user_id_to_delete IN 
      SELECT id FROM public."user"
      WHERE deletion_time IS NOT NULL AND deletion_time < CURRENT_TIMESTAMP - INTERVAL '30 days'
  LOOP
      -- Suppression des données liées dans la table 'kyc'
      DELETE FROM public.kyc WHERE user_id = user_id_to_delete;

      -- Suppression des données liées dans la table 'terms'
      DELETE FROM public.terms WHERE user_id = user_id_to_delete;

      -- Suppression des données liées dans la table 'pin'
      DELETE FROM public.pin WHERE user_id = user_id_to_delete;

      -- Suppression des données liées dans la table 'wallet'
      DELETE FROM public.wallet WHERE user_id = user_id_to_delete;

      -- Suppression des données liées dans la table 'user_push_token'
      DELETE FROM public.user_push_token WHERE user_id = user_id_to_delete;

      -- Suppression des posts et des données liées
      DELETE FROM public.post WHERE user_id = user_id_to_delete;

      -- Suppression des rapports d'utilisateur
      DELETE FROM public.user_report WHERE user_id = user_id_to_delete OR reported_user_id = user_id_to_delete;

      -- Finalement, suppression de l'utilisateur
      DELETE FROM public."user" WHERE id = user_id_to_delete;
      
      -- Note: Les transactions ne sont pas supprimées.
  END LOOP;
END;
$$ LANGUAGE plpgsql;