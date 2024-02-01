CREATE OR REPLACE FUNCTION hamming_distance(arg1 text, arg2 text) RETURNS int AS $$
BEGIN
  RETURN (SELECT bit_count(arg1::bytea) # bit_count(arg2::bytea));
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT;