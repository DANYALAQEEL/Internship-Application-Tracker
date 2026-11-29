# InternTrack — Assignment 2 (PHP 8.5 + PDO SQLite), deployed on Railway.
# Railway service setting: rootDirectory = /assignment-2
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
# On Railway, mount a volume at /data and set:
#   INTERNTRACK_DB_PATH=/data/interntrack.sqlite
#   INTERNTRACK_SESSION_PATH=/data/sessions
#   RAILWAY_RUN_UID=0
RUN mkdir -p /app/storage /data \
    && chmod -R 0775 /app/storage /data \
    && chown -R www-data:www-data /app/storage /data

USER www-data

EXPOSE 8080

CMD ["sh", "-c", "php -S 0.0.0.0:${PORT:-8080} -t /app /app/router.php"]
