# The plan generator limits APP to moodle or suitecrm and supplies the reviewed git reference.
FROM docker.io/library/composer@sha256:87eb088fe4f5fdd68c9774105352631ec6f822400ef2569dbc47fd8c52441416 AS composer
FROM docker.io/library/php@sha256:f09435151844f537f1a1effbd2168fa455c16e1033fa7699871d917915cb28c8
ARG APP
ARG SOURCE
ARG REVISION
COPY --from=composer /usr/bin/composer /usr/local/bin/composer
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libfreetype6-dev libjpeg62-turbo-dev libpng-dev libicu-dev libzip-dev libonig-dev libxml2-dev && \
    docker-php-ext-configure gd --with-freetype --with-jpeg && \
    docker-php-ext-install -j2 gd intl zip pdo_mysql mysqli soap exif && \
    a2enmod rewrite && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
RUN git init && git remote add origin "$SOURCE" && git fetch --depth 1 origin "$REVISION" && \
    git checkout --detach FETCH_HEAD && test "$(git rev-parse HEAD)" = "$REVISION" && rm -rf .git && \
    chown -R www-data:www-data /var/www/html && install -d -m 700 -o www-data -g www-data /var/www/moodledata && \
    echo "max_input_vars=5000" > /usr/local/etc/php/conf.d/arcade.ini && \
    if [ "$APP" = moodle ]; then sed -i "s|/var/www/html|/var/www/html/public|g" /etc/apache2/sites-enabled/000-default.conf; fi
USER www-data
ENV COMPOSER_HOME=/tmp/composer
RUN composer install --no-interaction --no-dev --prefer-dist --no-plugins --no-scripts --optimize-autoloader
USER root
EXPOSE 80
CMD ["apache2-foreground"]
