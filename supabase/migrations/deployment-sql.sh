
#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get DB_URL from calling script arguments
DB_URL=$1
PASSWORD=$2

if [ -z $DB_URL ]; then
	# Ask for DB_URL
	echo "Database URL :"
	read DB_URL
fi

# Extract info from DB_URL
PROTOCOL=$(echo $DB_URL | sed -e's,^\(.*\)://.*$,\1,g')
USER=$(echo $DB_URL | sed -e's,^.*://\(.*\)@.*$,\1,g')
hostport=$(echo $DB_URL | sed -e's,^.*@\(.*\)/.*$,\1,g')
HOST=$(echo $hostport | cut -d: -f1)
PORT=$(echo $hostport | cut -d: -f2)
DB=$(echo $DB_URL | sed -e's,^.*/\(.*\)$,\1,g')

# Ask for password if not in URL (❗doesn't work with npm command❗)
if [ -z "$PASSWORD" ]; then
	echo "Password:"
	read -s PASSWORD
fi

# Show values
echo ">> Values"
echo "--------------"
echo "Host:      $HOST"
echo "Database:  $DB"
echo "Port:      $PORT"
echo "Protocole: $PROTOCOL"
echo "User:      $USER"
if [ -z "$PASSWORD" ]; then
		echo "Password:  is empty ❗"
else
		echo "Password:  ********"
fi
echo ""

# Check for missing components and display an error message
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ] || [ -z "$PASSWORD" ]; then
		echo "Error: URL must be 'protocol://username:password@host:port/dbname'"
		echo ""
		exit 1
fi

# PostgreSQL Extensions
echo ""
echo ">> Extensions :"
echo "--------------"
find "$SCRIPT_DIR/extensions" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "📦 $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

# Execute SQL files
echo ""
echo ">> Views :"
echo "--------------"
find "$SCRIPT_DIR/views" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🖥️ $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo ""
echo ">> Functions :"
echo "--------------"
find "$SCRIPT_DIR/functions" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "📜 $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo ""
echo ">> RLS :"
echo "--------------"

find "$SCRIPT_DIR/rls" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🛡️ $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo ""
echo ">> Triggers :"
echo "--------------"
find "$SCRIPT_DIR/triggers" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🔁 $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo ">> Cron jobs :"
echo "--------------"
find "$SCRIPT_DIR/cron" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🕐 $BASENAME" | sed 's/-/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done