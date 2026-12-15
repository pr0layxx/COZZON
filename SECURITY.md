# Reporting

Privately report defects to the repository owner with a redacted request ID and reproduction. Never publish tokens, customer data or provider payloads. Revoke affected sessions and rotate exposed secrets. Changing JWT_SECRET invalidates session, challenge, guest token and replay digests. Plan rotation before enabling production. Review docs/THREAT_MODEL.md.
