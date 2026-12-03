-- What FreshMart pays a supplier for one unit, so the model can work out margin. Run once.
-- NULL means "no supplier lists this product", so the rows already there stay valid.
ALTER TABLE dim.product ADD unit_cost decimal(10, 2) NULL;
