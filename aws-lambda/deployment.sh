#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

echo "🚀 AWS Lambda deployment..."

# check dependencies
for cmd in npm zip aws; do
    command -v $cmd >/dev/null 2>&1 || { echo "🔴 $cmd required. Install it and try again."; exit 1; }
done

# Ask for LAMBDA_NAME
echo "Lambda name:"
read LAMBDA_NAME

# Install node dependencies
cd "$SCRIPT_DIR/stripe-sensitive-data"
npm i

# Generate zip file
zip -r "../$LAMBDA_NAME.zip" .

# Deploy to AWS
cd ..
mkdir -p ./logs
aws lambda update-function-code --function-name $LAMBDA_NAME --zip-file "fileb://$LAMBDA_NAME.zip" > "logs/$LAMBDA_NAME.txt"

# Clean up
rm -r ./stripe-sensitive-data/node_modules
rm -r "./$LAMBDA_NAME.zip"