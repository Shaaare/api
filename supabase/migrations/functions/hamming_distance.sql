CREATE OR REPLACE FUNCTION hamming_distance(arg1 bytea, arg2 bytea) RETURNS int AS $$
BEGIN
  RETURN (SELECT bit_count(arg1) # bit_count(arg2));
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT;