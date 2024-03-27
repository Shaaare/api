#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get data from calling script arguments
LAMBDA_NAME=$1
LAMBDA_REGION=$2
LAMBDA_ACCESS_KEY_ID=$3
LAMBDA_SECRET_ACCESS_KEY=$4

echo ""
echo "🚀 AWS Lambda deployment"
echo "-------------------------"

# check dependencies
for cmd in npm zip aws; do
    command -v $cmd >/dev/null 2>&1 || { echo "🔴 $cmd required. Install it and try again."; exit 1; }
done

if [ -z $LAMBDA_NAME ]; then
  # Ask for LAMBDA_NAME
  echo "Lambda name (Stripe):"
  read LAMBDA_NAME
fi

if [ -z $LAMBDA_REGION ]; then
  echo "Lambda region (eu-west-1):"
  read LAMBDA_REGION
fi

if [ -z $LAMBDA_ACCESS_KEY_ID ]; then
  # Ask for LAMBDA_ACCESS_KEY_ID
  echo "Lambda deployment access key ID:"
  read LAMBDA_ACCESS_KEY_ID
fi

if [ -z $LAMBDA_SECRET_ACCESS_KEY ]; then
  # Ask for LAMBDA_SECRET_ACCESS_KEY
  echo "Lambda deployment secret access key:"
  read -s LAMBDA_SECRET_ACCESS_KEY
fi

# Install node dependencies
cd "$SCRIPT_DIR/stripe-sensitive-data"
npm i

# Generate zip file
echo ""
echo "📦 Creating zip file..."
zip -rq "../$LAMBDA_NAME.zip" .
echo "   ...created!"

# Deploy to AWS
cd ..
mkdir -p "../logs/lambda/$LAMBDA_NAME"

echo ""
echo "🔑 Configuring AWS CLI..."
aws configure --profile $LAMBDA_NAME set aws_access_key_id $LAMBDA_ACCESS_KEY_ID
aws configure --profile $LAMBDA_NAME set aws_secret_access_key $LAMBDA_SECRET_ACCESS_KEY
echo "   ...configured!"

echo ""
echo "🚀 Deploying to AWS Lambda..."
DATE_NOW=$(date +"%Y-%m-%dT%H-%M-%S")
aws lambda update-function-code --profile $LAMBDA_NAME --function-name $LAMBDA_NAME --region $LAMBDA_REGION --zip-file "fileb://$LAMBDA_NAME.zip" > "../logs/lambda/$LAMBDA_NAME/$DATE_NOW.txt"
echo "   ...deployed!"

# Clean up
echo ""
echo "🧹 Cleaning up..."
aws configure --profile $LAMBDA_NAME set aws_access_key_id ""
aws configure --profile $LAMBDA_NAME set aws_secret_access_key ""
rm -r ./stripe-sensitive-data/node_modules
rm -r "./$LAMBDA_NAME.zip"
echo "   ...done!"
echo ""