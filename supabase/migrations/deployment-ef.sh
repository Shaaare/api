PROJECT_REF=$1

if [ -z $PROJECT_REF ]; then
  echo "Project ref ID:"
  read PROJECT_REF
fi

# Delete old EFs
echo "Deleting old EFs..."
# npx supabase functions delete reward-manual-confirmation --project-ref $PROJECT_REF (Already deleted...)
# npx supabase functions delete clear_profile_pic_data --project-ref $PROJECT_REF (Already deleted...)
# npx supabase functions delete reward-confirmation --project-ref $PROJECT_REF (Already deleted...)
# npx supabase functions delete transaction-manual-confirmation --project-ref $PROJECT_REF

# Deploy EFs
echo "Deploying new EFs..."
npx supabase functions deploy account-deletion --project-ref $PROJECT_REF
npx supabase functions deploy account-deletion-email --project-ref $PROJECT_REF
npx supabase functions deploy account-reactivation --project-ref $PROJECT_REF
npx supabase functions deploy abi-add --project-ref $PROJECT_REF
npx supabase functions deploy clear-profile-pic-data --project-ref $PROJECT_REF
npx supabase functions deploy create-vectors-from-signed-url --project-ref $PROJECT_REF
npx supabase functions deploy create-vectors-from-url --project-ref $PROJECT_REF
npx supabase functions deploy decrypt --project-ref $PROJECT_REF
npx supabase functions deploy disposable-email-domain-updater --project-ref $PROJECT_REF
npx supabase functions deploy disposable-email-domain-updater-batch-processing --project-ref $PROJECT_REF
npx supabase functions deploy donate --project-ref $PROJECT_REF
npx supabase functions deploy duplicate --project-ref $PROJECT_REF
# npx supabase functions deploy fix-clean-vectors --project-ref $PROJECT_REF
# npx supabase functions deploy fix-post-vectors --project-ref $PROJECT_REF
# npx supabase functions deploy fix-posts-vectors --project-ref $PROJECT_REF
# npx supabase functions deploy fix-user-vectors --project-ref $PROJECT_REF
# npx supabase functions deploy fix-users-vectors --project-ref $PROJECT_REF
npx supabase functions deploy get-nonce --project-ref $PROJECT_REF
npx supabase functions deploy kyc-identity-verification --project-ref $PROJECT_REF --no-verify-jwt
npx supabase functions deploy kyc-verification-session --project-ref $PROJECT_REF
npx supabase functions deploy moderation --project-ref $PROJECT_REF
npx supabase functions deploy notation --project-ref $PROJECT_REF
npx supabase functions deploy notation-openai-request --project-ref $PROJECT_REF
npx supabase functions deploy payment --project-ref $PROJECT_REF
npx supabase functions deploy relayer-add --project-ref $PROJECT_REF
npx supabase functions deploy reward --project-ref $PROJECT_REF
npx supabase functions deploy rollback-profile-pic --project-ref $PROJECT_REF
npx supabase functions deploy rpc-add --project-ref $PROJECT_REF
npx supabase functions deploy sms-confirmation --project-ref $PROJECT_REF
npx supabase functions deploy sms-verification --project-ref $PROJECT_REF
npx supabase functions deploy storage-clear-post-bucket --project-ref $PROJECT_REF
npx supabase functions deploy storage-clear-post-folder --project-ref $PROJECT_REF
npx supabase functions deploy storage-clear-user-bucket --project-ref $PROJECT_REF
npx supabase functions deploy storage-clear-user-folder --project-ref $PROJECT_REF
npx supabase functions deploy storage-folder-deletion --project-ref $PROJECT_REF
npx supabase functions deploy transaction-confirmation --project-ref $PROJECT_REF --no-verify-jwt
npx supabase functions deploy transaction-retryer --project-ref $PROJECT_REF