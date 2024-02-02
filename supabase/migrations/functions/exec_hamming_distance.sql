
--- exec_hamming_distance POST
CREATE OR REPLACE FUNCTION exec_hamming_distance_post(new_hash bytea) 
RETURNS SETOF "public"."post" AS $$
BEGIN
 RETURN QUERY (
    SELECT *
    FROM "public"."post"
    WHERE hamming_distance(media_hash, new_hash) < 13
    );
END;
$$ LANGUAGE plpgsql;

--- exec_hamming_distance USER
CREATE OR REPLACE FUNCTION exec_hamming_distance_user(new_hash bytea) 
RETURNS SETOF "public"."user" AS $$
BEGIN
 RETURN QUERY (
    SELECT *
    FROM "public"."user"
    WHERE hamming_distance(media_hash, new_hash) < 13
    );
END;
$$ LANGUAGE plpgsql;
