@fx hx-users 1.0
# Declarative User Context, Device Telemetry & Offline-Safe Beacon Policy (.fx)
# Parsed and enforced with zero eval() / zero new Function() by public/hx-users.js.

endpoint: /_hs/events
contextEndpoint: /_hs/users/context
track: views, clicks, transitions
respectDNT: true
consent: implicit
offlineQueue: true
flushIntervalMs: 5000
maxBatchSize: 25
syncAuth: true
redact: password, pass, pwd, token, secret, authorization, cookie, ssn, cvv, pin
