
#!/bin/bash

echo "host :"
read HOST

echo "database :"
read DB

echo "port :"
read PORT

echo "user :"
read USER

echo "pasword :"
read -s DB_PASSWORD

SCRIPT_DIR=$(dirname "$0")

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