#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Ask for DB_URL
echo "Database URL :"
read DB_URL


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
	user_info=$(echo "$data_url" | awk -F'@' '{print $1}')
	host_db_info=$(echo "$data_url" | awk -F'@' '{print $2}')
	host_info=$(echo "$host_db_info" | awk -F'/' '{print $1}')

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

# Check database url
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ] || [ -z "$PASSWORD" ]; then
		echo "Error: URL must be 'protocol://username:password@host:port/dbname'"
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
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER:$PASSWORD@$HOST:$PORT/$DB"
else
	# Deploy all script
	"$SCRIPT_DIR/deployment-sql.sh" "$PROTOCOL://$USER:$PASSWORD@$HOST:$PORT/$DB"
	"$SCRIPT_DIR/deployment-ef.sh" "$PROJECT_REF"
	"$SCRIPT_DIR/deployment-webhook.sh" "$PROTOCOL://$USER:$PASSWORD@$HOST:$PORT/$DB"
fi