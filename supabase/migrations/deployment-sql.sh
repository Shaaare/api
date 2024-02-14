
#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get DB_URL from calling script arguments
DB_URL=$1

if [ -z $DB_URL ]; then
	# Ask for DB_URL
	echo "Database URL :"
	read DB_URL
fi

URL_PART1=$(echo "$DB_URL" | awk -F'://' '{print $1}')
URL_PART2=$(echo "$DB_URL" | awk -F'://' '{print $2}')

if [ -z $URL_PART2 ]; then
	# If without prefix of protocol
	user_info=$(echo "$URL_PART1" | awk -F'@' '{print $1}')
	host_db_info=$(echo "$URL_PART1" | awk -F'@' '{print $2}')
	host_info=$(echo "$host_db_info" | awk -F'/' '{print $1}')

	USER=$(echo "$user_info" | awk -F':' '{print $1}')
	PASSWORD=$(echo "$user_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
	HOST=$(echo "$host_info" | awk -F':' '{print $1}')
	PORT=$(echo "$host_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
	DB=$(echo "$host_db_info" | awk -F'/' '{if (NF>1) print $2; else print "";}')
else
	# If with prefix of protocol
	PROTOCOL=$(echo "$URL_PART1")
	data_url=$(echo "$URL_PART2")
	echo "data_url: $data_url"
	user_info=$(echo "$data_url" | awk -F'@' '{print $1}')
	echo "user_info: $user_info"
	host_db_info=$(echo "$data_url" | awk -F'@' '{print $2}')
	echo "host_db_info: $host_db_info"
	host_info=$(echo "$host_db_info" | awk -F'/' '{print $1}')
	echo "host_info: $host_info"

	USER=$(echo "$user_info" | awk -F':' '{if (NF>1) print $1; else print $user_info;}')
	PASSWORD=$(echo "$user_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
	HOST=$(echo "$host_info" | awk -F':' '{print $1}')
	PORT=$(echo "$host_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
	DB=$(echo "$host_db_info" | awk -F'/' '{if (NF>1) print $2; else print "";}')
fi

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
	echo "📦 $BASENAME" | sed 's/_/ /g'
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
	echo "🖥️ $BASENAME" | sed 's/_/ /g'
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
	echo "📜 $BASENAME" | sed 's/_/ /g'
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
	echo "🛡️ $BASENAME" | sed 's/_/ /g'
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
	echo "🔁 $BASENAME" | sed 's/_/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo ">> Cron jobs :"
echo "--------------"
find "$SCRIPT_DIR/cron" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🕐 $BASENAME" | sed 's/_/ /g'
	PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done