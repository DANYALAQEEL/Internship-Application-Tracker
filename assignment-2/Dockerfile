# InternTrack — Assignment 2 (PHP 8.5 + PDO SQLite), deployed on Render (Docker).
# Render service settings: Language = Docker, Root Directory = assignment-2, Instance Type = Free
FROM php:8.5-cli

# pdo_sqlite and mbstring are included in the official image; PHP settings live in a conf.d file.
RUN { \
      echo 'date.timezone = Asia/Karachi'; \
      echo 'expose_php = Off'; \
      echo 'display_errors = Off'; \
      echo 'log_errors = On'; \
    } > /usr/local/etc/php/conf.d/interntrack.ini

WORKDIR /app
COPY . /app

# Writable storage for the SQLite file and sessions.
# On Render Free there is no persistent disk: the database lives in /app/storage on the
# container filesystem and is recreated and re-seeded automatically on startup.
# On hosts that support volumes, mount one at /data and optionally set:
#   INTERNTRACK_DB_PATH=/data/interntrack.sqlite
#   INTERNTRACK_SESSION_PATH=/data/sessions
RUN mkdir -p /app/storage /data \
    && chmod -R 0775 /app/storage /data \
    && chown -R www-data:www-data /app/storage /data

USER www-data

EXPOSE 8080

CMD ["sh", "-c", "php -S 0.0.0.0:${PORT:-8080} -t /app /app/router.php"]
