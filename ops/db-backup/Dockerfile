# pg_dump 18 (must match or exceed the server's major version) + awscli for the
# S3-compatible upload. Runs once per start; Railway's cron fires it daily.
FROM postgres:18-bookworm

RUN apt-get update \
  && apt-get install -y --no-install-recommends awscli ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY backup.sh /usr/local/bin/backup.sh
RUN chmod +x /usr/local/bin/backup.sh

ENTRYPOINT ["/usr/local/bin/backup.sh"]
