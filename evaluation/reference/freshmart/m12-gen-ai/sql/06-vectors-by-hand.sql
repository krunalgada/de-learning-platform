-- M12-L06: vectors small enough to read. Three made-up axes: sweet, crunchy, juicy. Reads only.
DECLARE @shopper_wants VECTOR(3) = '[8, 3, 6]';

SELECT v.name,
       v.vec,
       ROUND(VECTOR_DISTANCE('cosine', CAST(v.vec AS VECTOR(3)), @shopper_wants), 3) AS cosine_distance,
       ROUND(VECTOR_DISTANCE('euclidean', CAST(v.vec AS VECTOR(3)), @shopper_wants), 3) AS euclidean_distance,
       ROUND(VECTOR_DISTANCE('dot', CAST(v.vec AS VECTOR(3)), @shopper_wants), 3) AS dot_distance
FROM (VALUES
    (N'Apples',   '[6, 8, 6]'),
    (N'Bananas',  '[8, 1, 2]'),
    (N'Carrots',  '[3, 9, 3]'),
    (N'Grapes',   '[7, 3, 8]'),
    (N'Cucumber', '[1, 6, 9]'),
    (N'Mango',    '[9, 1, 7]')
) AS v (name, vec)
ORDER BY cosine_distance;

-- The length of a vector, and the same vector shrunk to length 1.
SELECT ROUND(VECTOR_NORM(@shopper_wants, 'norm2'), 3) AS length_of_vector,
       VECTOR_NORMALIZE(@shopper_wants, 'norm2') AS same_direction_length_one;
GO
