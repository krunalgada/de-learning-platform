-- stores: one row per FreshMart store (40 rows, loaded by Scripts/PostDeployment.sql).
CREATE TABLE dbo.stores
(
    store_id   int           NOT NULL,
    store_name nvarchar(100) NOT NULL,
    city       nvarchar(50)  NOT NULL,
    region     nvarchar(20)  NOT NULL,
    opened_on  date          NOT NULL,
    CONSTRAINT pk_stores PRIMARY KEY CLUSTERED (store_id),
    CONSTRAINT ck_stores_region CHECK (region IN (N'North', N'South', N'London', N'Midlands', N'Scotland', N'Wales'))
);
