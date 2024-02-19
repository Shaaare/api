# Get DB_URL from calling script arguments
PROJECT_REF=$1

# Ask for DB_URL
if [ -z $PROJECT_REF ]; then
  echo "Project ref :"
  read PROJECT_REF
fi

npx supabase functions deploy notation --project-ref $PROJECT_REF
npx supabase functions deploy moderation --project-ref $PROJECT_REF
npx supabase functions deploy reward --project-ref $PROJECT_REF
npx supabase functions deploy reward-webhook --project-ref $PROJECT_REF --no-verify-jwt
npx supabase functions deploy rollback-profile-pic --project-ref $PROJECT_REF
npx supabase functions deploy sms-confirmation --project-ref $PROJECT_REF
npx supabase functions deploy sms-verification --project-ref $PROJECT_REF
