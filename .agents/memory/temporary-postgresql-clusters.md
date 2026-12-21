---
name: Temporary PostgreSQL clusters
description: Local PostgreSQL test clusters need an explicit socket directory in this workspace.
---

When starting a disposable PostgreSQL cluster, create a temporary directory and pass it as the Unix socket directory with `pg_ctl -o "-k <temporary-directory>"`. Verify the database name and loopback network using PostgreSQL CIDR predicates rather than comparing the rendered IP string exactly.

**Why:** This environment may not have `/run/postgresql`, and `inet_server_addr()` can render a loopback host with a `/32` suffix.

**How to apply:** Use this setup for isolated integration or browser tests. Keep test connections on `127.0.0.1`, and stop the cluster and remove its data directory when the test ends.
