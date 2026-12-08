# Keeping embeddings in step: SwiftShip

I changed feedback 9 and ran ai.refresh_feedback_embeddings: 1 row was embedded again.

Chosen method: compare text_hash with the hash of embed_input, run on demand or on a schedule.

Not chosen: a trigger that calls the model. It slows every write, and the write fails
when the model is unavailable.
