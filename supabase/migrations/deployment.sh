#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Ask for DB_URL
echo "Database URL :"
read DB_URL

# Extract info from DB_URL
PROTOCOL=$(echo $DB_URL | sed -e's,^\(.*\)://.*$,\1,g')
USER=$(echo $DB_URL | sed -e's,^.*://\(.*\)@.*$,\1,g')
hostport=$(echo $DB_URL | sed -e's,^.*@\(.*\)/.*$,\1,g')
HOST=$(echo $hostport | cut -d: -f1)
PORT=$(echo $hostport | cut -d: -f2)
DB=$(echo $DB_URL | sed -e's,^.*/\(.*\)$,\1,g')

# Check database url
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ]; then
		echo "Error: URL must be 'protocol://username@host:port/dbname'"
		echo ""
		exit 1
fi

# Ask for password if not in URL (❗doesn't work with npm command❗)
if [ -z "$PASSWORD" ]; then
	echo "Database password:"
	read -s PASSWORD
fi

if [ -z "$PASSWORD" ]; then
	echo "Error: Password is not defined."
	echo ""
	exit 1
fi

# Ask for project ref
echo "Project ref :"
read PROJECT_REF

if [ "$PROJECT_REF" ]; then
	# Get API_URL from calling script arguments
	echo "API url : "
	read API_URL

	if [ -z "$API_URL" ]; then
		echo "Error: API_URL is not defined."
		echo ""
		exit 1
	fi

	# Ask service_role token
	echo "API service_role token :"
	read -s SERVICE_ROLE_TOKEN

	# Ask service_role token
	if [ -z $SERVICE_ROLE_TOKEN ]; then
		echo "Error: API service_role is not defined."
		echo ""
		exit 1
	fi
fi

# Ask for LAMBDA_NAME
echo "Lambda name:"
read LAMBDA_NAME
if [ -z $LAMBDA_NAME ]; then
	echo "Error: LAMBDA_NAME is not defined."
	echo ""
	exit 1
fi

# Ask for LAMBDA_REGION
echo "Lambda region:"
read LAMBDA_REGION
if [ -z $LAMBDA_REGION ]; then
	echo "Error: LAMBDA_REGION is not defined."
	echo ""
	exit 1
fi

# Ask for LAMBDA_ACCESS_KEY_ID
echo "Lambda deployment access key ID:"
read LAMBDA_ACCESS_KEY_ID
if [ -z $LAMBDA_ACCESS_KEY_ID ]; then
	echo "Error: LAMBDA_ACCESS_KEY_ID is not defined."
	echo ""
	exit 1
fi

# Ask for LAMBDA_SECRET_ACCESS_KEY
echo "Lambda deployment secret access key:"
read -s LAMBDA_SECRET_ACCESS_KEY
if [ -z $LAMBDA_SECRET_ACCESS_KEY ]; then
	echo "Error: LAMBDA_SECRET_ACCESS_KEY is not defined."
	echo ""
	exit 1
fi

# Show values
echo ""
echo ">> Lambda values"
echo "------------------"
echo "Lambda name              :  $LAMBDA_NAME"
echo "Lambda region            : $LAMBDA_REGION"
echo "Lambda access key ID     : $LAMBDA_ACCESS_KEY_ID"
if [ -z "$LAMBDA_SECRET_ACCESS_KEY" ]; then
	echo "Lambda secret access key : is empty ❗"
else
	echo "Lambda secret access key : ********"
fi

echo ""
echo ">> Supabase values"
echo "------------------"

if [ -z "$PROJECT_REF" ]; then
echo "Project ref              : is empty ❗"
else
echo "Project ref              : $PROJECT_REF"
fi

if [ -z "$API_URL" ]; then
echo "API Url                  : is empty ❗"
else
echo "API Url                  : $API_URL"
fi

echo "DB Host                  : $HOST"
echo "DB Name                  : $DB"
echo "DB Port                  : $PORT"
echo "Db Protocole             : $PROTOCOL"
echo "DB User                  : $USER"
if [ -z "$PASSWORD" ]; then
	echo "DB Password              : is empty ❗"
else
	echo "DB Password              : ********"
fi
if [ -z "$SERVICE_ROLE_TOKEN" ]; then
	echo "API Service Role Token   : is empty ❗"
else
	echo "API Service Role Token   : ********"
fi
echo ""

# Check project ref
if [ -z "$PROJECT_REF" ]; then
	echo "⚠️        Project ref is missing.         ⚠️"
	echo "⚠️ Cannot start EF and webhook deployment ⚠️"
	echo ""

	# User confirmation
	echo "Are you sure you want to continue? (y/n)"
	read REPLY
	echo ""
	if [[ ! $REPLY =~ ^[Yy]$ ]]; then
		exit 1
	fi

	# Deploy sql script only
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD"
	"$SCRIPT_DIR/../../aws-lambda/deployment.sh" "$LAMBDA_NAME" "$LAMBDA_REGION" "$LAMBDA_ACCESS_KEY_ID" "$LAMBDA_SECRET_ACCESS_KEY"
else
	# Deploy all script
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD"
	"$SCRIPT_DIR/deployment-ef.sh" "$PROJECT_REF"
	"$SCRIPT_DIR/deployment-webhook.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD" "$API_URL" "$SERVICE_ROLE_TOKEN"	
	"$SCRIPT_DIR/../../aws-lambda/deployment.sh" "$LAMBDA_NAME" "$LAMBDA_REGION" "$LAMBDA_ACCESS_KEY_ID" "$LAMBDA_SECRET_ACCESS_KEY"
fi