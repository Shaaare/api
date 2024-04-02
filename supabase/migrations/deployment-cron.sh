#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get DB_URL from calling script arguments
DB_URL=$1
PASSWORD=$2
API_URL=$3
SERVICE_ROLE_TOKEN=$4

# Ask DB_URL if null
if [ -z $DB_URL ]; then
	echo "Database URL:"
	read DB_URL
fi

if [ -z "$DB_URL" ]; then
	echo "Error: DB URL is not defined."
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

# Get API_URL from calling script arguments
if [ -z $API_URL ]; then
	echo "API url: "
	read API_URL
fi

if [ -z "$API_URL" ]; then
	echo "Error: API URL is not defined."
	echo ""
	exit 1
fi

# Ask service_role token
if [ -z $SERVICE_ROLE_TOKEN ]; then
	echo "API service_role token:"
	read -s SERVICE_ROLE_TOKEN
fi

if [ -z $SERVICE_ROLE_TOKEN ]; then
	echo "Error: API service_role is not defined."
	echo ""
	exit 1
fi

# Extract info from DB_URL
PROTOCOL=$(echo $DB_URL | sed -e's,^\(.*\)://.*$,\1,g')
USER=$(echo $DB_URL | sed -e's,^.*://\(.*\)@.*$,\1,g')
hostport=$(echo $DB_URL | sed -e's,^.*@\(.*\)/.*$,\1,g')
HOST=$(echo $hostport | cut -d: -f1)
PORT=$(echo $hostport | cut -d: -f2)
DB=$(echo $DB_URL | sed -e's,^.*/\(.*\)$,\1,g')

# Deploy ef handlers for cron jobs
echo ""
echo ">> EF handler:"
echo "--------------"
find "$SCRIPT_DIR/cron-handler" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🎯 $BASENAME" | sed 's/-/ /g'
	sed "s|API_URL|$API_URL|g" "$FILE" | sed "s|SERVICE_ROLE_TOKEN|$SERVICE_ROLE_TOKEN|g" | PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB
done

# Deploy cron jobs
echo ""
echo ">> Cron jobs:"
echo "--------------"
find "$SCRIPT_DIR/cron" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🕐 $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done