
#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

echo "Database URL:"
read DB_URL

# Extract the host, db, port, protocol, user and password from the URL
HOST=$(echo $DB_URL | sed -n 's,.*@\([^:]*\):.*,\1,p')
DB=$(echo $DB_URL | sed -n 's,.*/\([^?]*\).*,\1,p')
PORT=$(echo $DB_URL | sed -n 's,.*:\([^/]*\)/.*,\1,p')
# PROTOCOL=$(echo $DB_URL | sed -n 's,\(.*\)://.*,\1,p')
USER=$(echo $DB_URL | sed -n 's,.*://\([^:]*\):.*,\1,p')
PASSWORD=$(echo $DB_URL | sed -n 's,.*://[^:]*:\([^@]*\)@.*,\1,p')

# Show values
echo "host: $HOST"
echo "database: $DB"
echo "port: $PORT"
echo "user: $USER"

# Prompt for missing values
if [ -z "$HOST" ]; then
	echo "host:"
	read HOST
fi

if [ -z "$DB" ]; then
	echo "database:"
	read DB
fi

if [ -z "$PORT" ]; then
	echo "port:"
	read PORT
fi

if [ -z "$USER" ]; then
	echo "user:"
	read USER
fi

if [ -z "$PASSWORD" ]; then
	echo "pasword:"
	read -s PASSWORD
fi

# Run the SQL files
echo ""
echo "Views:"
find "$SCRIPT_DIR/views" -name '*.sql' | while read FILE
do
	echo $FILE
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo "RLS:"
find "$SCRIPT_DIR/rls" -name '*.sql' | while read FILE
do
	echo $FILE
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo "Triggers:"
find "$SCRIPT_DIR/triggers" -name '*.sql' | while read FILE
do
	echo $FILE
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done