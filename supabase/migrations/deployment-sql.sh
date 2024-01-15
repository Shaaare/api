
#!/bin/bash
SCRIPT_DIR=$(dirname "$0")

# Ask for DB_URL
echo "Database URL :"
read DB_URL

if [[ $DB_URL == *"://"* ]]; then
		PROTOCOL=$(echo "$DB_URL" | awk -F'://' '{print $1}')
		data_url=$(echo "$DB_URL" | awk -F'://' '{print $2}')
		user_info=$(echo "$data_url" | awk -F'@' '{print $1}')
		host_db_info=$(echo "$data_url" | awk -F'@' '{print $2}')
		host_info=$(echo "$host_db_info" | awk -F'/' '{print $1}')

		USER=$(echo "$user_info" | awk -F':' '{print $1}')
		PASSWORD=$(echo "$user_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
		HOST=$(echo "$host_info" | awk -F':' '{print $1}')
		PORT=$(echo "$host_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
		DB=$(echo "$host_db_info" | awk -F'/' '{if (NF>1) print $2; else print "";}')
	else
		user_info=$(echo "$DB_URL" | awk -F'@' '{print $1}')
		host_db_info=$(echo "$DB_URL" | awk -F'@' '{print $2}')
		host_info=$(echo "$host_db_info" | awk -F'/' '{print $1}')

		USER=$(echo "$user_info" | awk -F':' '{print $1}')
		PASSWORD=$(echo "$user_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
		HOST=$(echo "$host_info" | awk -F':' '{print $1}')
		PORT=$(echo "$host_info" | awk -F':' '{if (NF>1) print $2; else print "";}')
		DB=$(echo "$host_db_info" | awk -F'/' '{if (NF>1) print $2; else print "";}')
fi

# # Extract values from DB_URL
# # baseurl=$(echo "postgresql://user:password@127.0.0.1:54322/postgres" | grep -oP '^[^:]+|(?<=://).*')
# # PROTOCOL=$(echo $DB_URL | grep -o '^[^:]*')
# HOST=$(echo $DB_URL | sed -n 's,.*@\([^:/]*\).*,\1,p')
# PORT=$(echo $DB_URL | sed -n 's,.*:\([^/]*\)/.*,\1,p')
# DB=$(echo $DB_URL | sed -n 's,.*/([^/?]+),\1,p')
# USER=$(echo $DB_URL | sed -n 's,.*://\([^:@]*\).*,\1,p')
# PASSWORD=$(echo $DB_URL | sed -n 's,.*://[^:]*:\([^@]*\)@.*,\1,p')

if [ -z "$DB_URL" ]; then
# Ask for values if not provided
	if [ -z "$HOST" ]; then
		echo "host :"
		read HOST
	fi
	if [ -z "$DB" ]; then
		echo "database :"
		read DB
	fi
	if [ -z "$PORT" ]; then
		echo "port :"
		read PORT
	fi
	if [ -z "$USER" ]; then
		echo "user :"
		read USER
	fi
fi

# Check for missing components and display an error message
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ]; then
		echo "Error: URL must be 'protocol://username[:password]@host:port/dbname'"
		exit 1
fi

if [ -z "$PASSWORD" ]; then
	echo "pasword :"
	read -s PASSWORD
fi


# # Show values
# exho ""
# echo "Host: $HOST"
# echo "Database: $DB"
# echo "Port: $PORT"
# echo "Protocole: $PROTOCOL"
# echo "User: $USER"
# echo "Pass: $PASSWORD"

# Execute SQL files
echo ""
echo "Views :"
find "$SCRIPT_DIR/views" -name '*.sql' | while read FILE
do
    echo $FILE
    PGPASSWORD=$DB_PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo "RLS :"
find "$SCRIPT_DIR/rls" -name '*.sql' | while read FILE
do
    echo $FILE
    PGPASSWORD=$DB_PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done

echo ""
echo "Triggers :"
find "$SCRIPT_DIR/triggers" -name '*.sql' | while read FILE
do
    echo $FILE
    PGPASSWORD=$DB_PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$FILE"
done