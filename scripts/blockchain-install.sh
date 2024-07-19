SCRIPT_DIR=$(dirname "$0")

# Check .env file
ENV_FILE="$SCRIPT_DIR/../supabase/functions/.env"
echo "env file: $ENV_FILE"
KEY="SUPABASE_SERVICE_ROLE_KEY"
IS_EXIST=false
# Check if SUPABASE_SERVICE_ROLE_KEY already exists in the .env file
if grep -q "^$KEY=" "$ENV_FILE"; then
  IS_EXIST=true
fi
if [ "$IS_EXIST" = false ]; then
  # Add Service Role Key in .env file
  echo "Supabase Service Role Key:"
  read -s SERVICE_ROLE
  echo "SUPABASE_SERVICE_ROLE_KEY=\"$SERVICE_ROLE\"" >> $ENV_FILE
fi

# Install RPC functions
ts-node $SCRIPT_DIR/blockchain/rpc-install.ts