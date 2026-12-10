-- M13-L06. Safe to run twice. Every grant goes to the managers group, never to one person.
-- Edit the group name to your own (the name you gave {{MANAGERS_GROUP}} in M13-L02).
GRANT SELECT ON SCHEMA::fact TO [{{MANAGERS_GROUP}}];
GRANT SELECT ON SCHEMA::rpt TO [{{MANAGERS_GROUP}}];
GRANT SELECT ON dim.calendar TO [{{MANAGERS_GROUP}}];
GRANT SELECT ON dim.store TO [{{MANAGERS_GROUP}}];
GRANT SELECT ON dim.customer TO [{{MANAGERS_GROUP}}];

-- DENY beats GRANT: nothing in these two schemas is readable or runnable by the group.
DENY SELECT ON SCHEMA::stg TO [{{MANAGERS_GROUP}}];
DENY EXECUTE ON SCHEMA::etl TO [{{MANAGERS_GROUP}}];
