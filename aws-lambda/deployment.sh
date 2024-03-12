#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Ask for DB_URL
echo "Lambda name :"
read LAMBDA_NAME

# Install node dependencies
cd "$SCRIPT_DIR/stripe-sensitive-data"
npm i

# Generate zip file
zip -r "../$LAMBDA_NAME.zip" .

# Deploy to AWS
cd ..
# aws lambda update-function-code --function-name $LAMBDA_NAME --zip-file "fileb://$LAMBDA_NAME.zip"

# Clean up
rm -r ./stripe-sensitive-data/node_modules
rm -r "./$LAMBDA_NAME.zip"