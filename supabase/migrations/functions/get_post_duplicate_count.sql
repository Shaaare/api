CREATE OR REPLACE FUNCTION get_post_duplicate_count(p_post_id INT, p_threshold NUMERIC)
RETURNS INTEGER AS $$
DECLARE
    matching_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO matching_count
    FROM media_vector m, 
         (SELECT vector FROM media_vector WHERE post_id = p_post_id) v
    WHERE m.post_id <> p_post_id
    AND 1 - (m.vector <=> v.vector) > p_threshold;

    RETURN matching_count;
END;
$$ LANGUAGE plpgsql;