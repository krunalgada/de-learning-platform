-- M12-L06: vectors small enough to read. Three made-up axes: fast, careful, friendly. Reads only.
DECLARE @customer_wants VECTOR(3) = '[7, 8, 4]';

SELECT v.name,
       v.vec,
       ROUND(VECTOR_DISTANCE('cosine', CAST(v.vec AS VECTOR(3)), @customer_wants), 3) AS cosine_distance,
       ROUND(VECTOR_DISTANCE('euclidean', CAST(v.vec AS VECTOR(3)), @customer_wants), 3) AS euclidean_distance,
       ROUND(VECTOR_DISTANCE('dot', CAST(v.vec AS VECTOR(3)), @customer_wants), 3) AS dot_distance
FROM (VALUES
    (N'Same day',      '[9, 4, 3]'),
    (N'Next day',      '[7, 5, 5]'),
    (N'Economy',       '[2, 4, 5]'),
    (N'Fragile care',  '[3, 9, 5]'),
    (N'Signature',     '[4, 8, 8]'),
    (N'Doorstep help', '[2, 6, 9]')
) AS v (name, vec)
ORDER BY cosine_distance;

-- The length of a vector, and the same vector shrunk to length 1.
SELECT ROUND(VECTOR_NORM(@customer_wants, 'norm2'), 3) AS length_of_vector,
       VECTOR_NORMALIZE(@customer_wants, 'norm2') AS same_direction_length_one;
GO
