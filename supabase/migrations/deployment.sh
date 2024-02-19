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

echo "API url : "
read API_URL

# Check API url
if [ -z "$API_URL" ]; then
		echo "Error: API url is not defined."
		echo ""
		exit 1
fi


echo "Project ref :"
read PROJECT_REF

# Check project ref
if [ -z "$PROJECT_REF" ]; then
	echo "⚠️ Project ref is missing and cannot start EF and webhook deployment ⚠️"
	echo ""
	# Deploy sql script only
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD"
else
	# Deploy all script
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD"
	"$SCRIPT_DIR/deployment-ef.sh" "$PROJECT_REF"
	"$SCRIPT_DIR/deployment-webhook.sh" "$PROTOCOL://$USER@$HOST:$PORT/$DB" "$PASSWORD" "$API_URL"
fi