# Ask for DB_URL
echo "Project ref :"
read PROJECT_REF

npx supabase functions deploy reward --project-ref $PROJECT_REF
npx supabase functions deploy reward-webhook --project-ref $PROJECT_REF --no-verify-jwt