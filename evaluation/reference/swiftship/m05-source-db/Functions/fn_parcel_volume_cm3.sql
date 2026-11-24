-- fn_parcel_volume_cm3: scalar function. Volume of one parcel in cubic centimetres.
CREATE FUNCTION dbo.fn_parcel_volume_cm3 (@length_cm int, @width_cm int, @height_cm int)
RETURNS bigint
WITH SCHEMABINDING
AS
BEGIN
    RETURN CAST(@length_cm AS bigint) * @width_cm * @height_cm;
END;
