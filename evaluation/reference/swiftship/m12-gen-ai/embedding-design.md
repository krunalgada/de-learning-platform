# Embedding design: SwiftShip

embed_input is depot_name | city | clean_text.

| Column | In or out | Why |
|---|---|---|
| depot_name, city | in | A question may name a place |
| clean_text | in | The meaning, with email and phone hidden |
| feedback_text | out | It can hold personal data |
| rating | out | Filter on it with SQL instead |
| channel, tags, dates | out | They add noise |

Model text-embedding-3-small, column VECTOR(1536). text_hash records what was embedded.
