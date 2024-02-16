#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get DB_URL from calling script arguments
DB_URL=$1
PASSWORD=$2
API_URL=$3

# Ask DB_URL if null
if [ -z $DB_URL ]; then
	echo "Database URL :"
	read DB_URL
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
	echo "API url : "
	read API_URL
fi


# Extract info from DB_URL
PROTOCOL=$(echo $DB_URL | sed -e's,^\(.*\)://.*$,\1,g')
USER=$(echo $DB_URL | sed -e's,^.*://\(.*\)@.*$,\1,g')
hostport=$(echo $DB_URL | sed -e's,^.*@\(.*\)/.*$,\1,g')
HOST=$(echo $hostport | cut -d: -f1)
PORT=$(echo $hostport | cut -d: -f2)
DB=$(echo $DB_URL | sed -e's,^.*/\(.*\)$,\1,g')

# Show values
echo ">> Values"
echo "--------------"
echo "Host:      $HOST"
echo "Database:  $DB"
echo "Port:      $PORT"
echo "Protocole: $PROTOCOL"
echo "User:      $USER"
echo "API URL:   $API_URL"
if [ -z "$PASSWORD" ]; then
		echo "Password:  is empty ❗"
else
		echo "Password:  ********"
fi
echo ""

# Execute SQL files
find "$SCRIPT_DIR/webhooks" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🔁 $BASENAME" | sed 's/_/ /g'
	sed "s|BASE_URL|$API_URL|g" "$FILE" | PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB
done
