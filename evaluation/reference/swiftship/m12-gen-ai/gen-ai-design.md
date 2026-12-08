# SwiftShip gen AI design (R11)

## The two questions

1. "Which feedback is about the same problem as this one?" Answered from dbo.delivery_feedback.
2. "What does SwiftShip policy say about this?" Answered from dbo.policy_pages.

## What must never reach a model

- Email addresses
- Phone numbers

Feedback is redacted into clean_text first, and only clean_text is sent.
Tracking references stay: staff need them and they do not name a person.
