# PROMPTS.md

## Prompt 1
You are a senior backend engineer. Implement a Node 20 + TypeScript thin Experience API for a telecom cart that sits on top of a non-persistent Salesforce cart context.

Use the following specs verbatim:

[PASTE SPEC-A-architecture.md]
[PASTE SPEC-B-api.md]

Constraints:
- no real Salesforce calls; implement a SalesforceCartClient test double with realistic behavior including expiry
- no database; in-memory stores only
- unit tests for critical paths
- minimal HTTP framework

Output:
- src/ code
- tests/ using vitest
- README.md with setup/run/test and tradeoffs

## Notes
- I accepted the proposed layering and added a stable Experience cart store to rehydrate after SF expiry.
- I adjusted TTL to 15 minutes to mimic typical session cart expiry.
