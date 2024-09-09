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
echo "Database URL:"
read DB_URL

# Extract info from DB_URL
PROTOCOL=$(echo $DB_URL | sed -e's,^\(.*\)://.*$,\1,g')
USER=$(echo $DB_URL | sed -e's,^.*://\(.*\)@.*$,\1,g')
hostport=$(echo $DB_URL | sed -e's,^.*@\(.*\)/.*$,\1,g')
HOST=$(echo $hostport | cut -d: -f1)
PORT=$(echo $hostport | cut -d: -f2)
DB=$(echo $DB_URL | sed -e's,^.*/\(.*\)$,\1,g')

# Check for missing components and display an error message
if [ -z "$USER" ] || [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB" ]; then
		echo "Error: URL must be 'protocol://username@host:port/dbname'"
		echo ""
		exit 1
fi

# Ask for password if not in URL (❗doesn't work with npm command❗)
if [ -z "$PASSWORD" ]; then
	echo "Password:"
	read -s PASSWORD
fi

# Apply SQL files dev only

# OB Step for dev environment
# Dev users (+33600000000, +33611111111, ...) not impacted by "check ob step update" restrictions
echo ""
echo "📜 OB Step for dev environment"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_ob_step-all_done-policy.sql"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_ob_step-update-policy.sql"

# No create post limit for test users in dev environment
# Dev users (+33600000000, +33611111111, ...) not impacted by "3 post/day" restrictions
echo ""
echo "🛡️ No create post limit for test users"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/rls/_post-insert-rls.sql"

# No retries restiction for dev users in dev environment
# Dev users (+33600000000, +33611111111, ...) not impacted by "3 retries/day" restrictions
echo ""
echo "📜 No retries restiction for test users"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_retries_first_time_post-update-policy.sql"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_retries_first_time_profile_pic-update-policy.sql"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_retries_posts-update-policy.sql"
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/functions/_retries_profile_pic-update-policy.sql"

# More realtime options for dev users in dev environment
PGPASSWORD=$PASSWORD psql -h $HOST -p $PORT -U $USER -d $DB -f "$SCRIPT_DIR/realtime/_realtime.sql"