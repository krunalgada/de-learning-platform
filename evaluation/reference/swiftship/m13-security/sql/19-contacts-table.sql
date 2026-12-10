-- M13-L19. Run in {{SQL_DB}} as the work user. Safe to run twice.
-- Contact details for the loyalty customers. The next script (customer_contacts.sql) fills it.
IF OBJECT_ID(N'dbo.customer_contacts', N'U') IS NULL
    CREATE TABLE dbo.customer_contacts
    (
        customer_id   int           NOT NULL,
        email         nvarchar(256) NOT NULL,
        phone         nvarchar(20)  NOT NULL,
        date_of_birth date          NOT NULL,
        member_number nvarchar(20)  NOT NULL,
        CONSTRAINT pk_customer_contacts PRIMARY KEY CLUSTERED (customer_id),
        CONSTRAINT fk_customer_contacts_customers FOREIGN KEY (customer_id) REFERENCES dbo.customers (customer_id)
    );
GO
