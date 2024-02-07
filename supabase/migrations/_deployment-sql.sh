
#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Alert for dev only
echo ""
echo "⚠️                               ⚠️"
echo "⚠️     Script for dev only       ⚠️"
echo "⚠️                               ⚠️"
echo ""
echo "Are you sure to continue? [y/N]"
read OK
if [ "$OK" != "y" ] && [ "$OK" != "Y" ]; then
	exit 1
fi

# Ask for DB_URL
echo "Database URL :"
read DB_URL

# Execute prod script
"$SCRIPT_DIR/deployment-sql.sh" "$DB_URL"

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

# Check for missing components and display an error message
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ] || [ -z "$PASSWORD" ]; then
		echo "Error: URL must be 'protocol://username:password@host:port/dbname'"
		echo ""
		exit 1
fi

# Apply SQL files dev only
echo ""
echo ""
echo "⚠️ Dev ⚠️"
echo "--------------"

# OB Step for dev environment
# Dev users (+33600000000, +33611111111, ...) not impacted by "check ob step update" restrictions
echo "⚠️ OB Step for dev environment"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_check_ob_step_update.sql"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/triggers/_check_ob_step_trigger.sql"