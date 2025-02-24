#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Check .env file
ENV_FILE="$SCRIPT_DIR/../supabase/functions/.env"
IS_ENV_FILE_EXIST=false
if [ -f "$ENV_FILE" ]; then
  IS_ENV_FILE_EXIST=true
fi

if [ "$IS_ENV_FILE_EXIST" = false ]; then
  echo "⚠️⚠️⚠️ Generate \".env\" after execute this script. ⚠️⚠️⚠️"
  echo "To fix:"
  echo "  > for prod: npm run genEnv:prod"
  echo "  > for dev : npm run genEnv:dev"
  exit 1
fi

# Add Service Role Key in .env file
echo "env file: $ENV_FILE"
KEY="SUPABASE_SERVICE_ROLE_KEY"
IS_ROLE_KEY_EXIST=false
# Check if SUPABASE_SERVICE_ROLE_KEY already exists in the .env file
if grep -q "^$KEY=" "$ENV_FILE"; then
  IS_ROLE_KEY_EXIST=true
fi
if [ "$IS_ROLE_KEY_EXIST" = false ]; then
  # Add Service Role Key in .env file
  echo "Supabase Service Role Key:"
  read -s SERVICE_ROLE
  echo "SUPABASE_SERVICE_ROLE_KEY=\"$SERVICE_ROLE\"" >> $ENV_FILE
fi

# Install Polygon RPC and XKO Token
echo "Install Polygon RPC..."
npx ts-node $SCRIPT_DIR/blockchain/polygon-rpc-install.ts

echo "Install XKO Token..."
npx ts-node $SCRIPT_DIR/blockchain/xko-token-install.ts

# Remove Service Role Key in .env file
if [ "$IS_ROLE_KEY_EXIST" = false ]; then
  # Creating a temporary file without the SUPABASE_SERVICE_ROLE_KEY line
  grep -v "^$KEY=" "$ENV_FILE" > "$ENV_FILE.tmp" && mv "$ENV_FILE.tmp" "$ENV_FILE"
fi