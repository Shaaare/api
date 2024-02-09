#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Get DB_URL from calling script arguments
DB_URL=$1

# Get BASE_URL from calling script arguments
echo "Webhook: Supabase api url : "
read BASE_URL

# Ask DB_URL if null
if [ -z $DB_URL ]; then
	echo "Database URL :"
	read DB_URL
fi

# Extract info from DB_URL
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

# Execute SQL files
find "$SCRIPT_DIR/webhooks" -name '*.sql' -not -name '_*' | while read FILE
do
	echo ""
	BASENAME=$(basename "$FILE" .sql)
	echo "🔁 $BASENAME" | sed 's/_/ /g'
	sed "s|BASE_URL|$BASE_URL|g" "$FILE" | PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB
done
