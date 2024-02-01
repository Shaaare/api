CREATE OR REPLACE FUNCTION exec_hamming_distance(new_hash text) 
RETURNS SETOF "public"."post" AS $$
BEGIN
 RETURN (
    SELECT *
    FROM "public"."post"
    WHERE hamming_distance(media_hash, new_hash) < 3
    );
END;
$$ LANGUAGE plpgsql;
