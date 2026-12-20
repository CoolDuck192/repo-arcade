FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/library/composer@sha256:87eb088fe4f5fdd68c9774105352631ec6f822400ef2569dbc47fd8c52441416 AS composer
FROM docker.io/library/php@sha256:f09435151844f537f1a1effbd2168fa455c16e1033fa7699871d917915cb28c8
ARG APP=moodle
COPY --from=composer /usr/bin/composer /usr/local/bin/composer
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libfreetype6-dev libjpeg62-turbo-dev libpng-dev libicu-dev libzip-dev libonig-dev libxml2-dev libcurl4-openssl-dev libldap-dev && \
    docker-php-ext-configure gd --with-freetype --with-jpeg && \
    docker-php-ext-install -j2 gd intl zip pdo_mysql mysqli soap exif bcmath && \
    a2enmod rewrite && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
ADD --checksum=sha256:0b263541703c36609d6dca738ca3d13f49984a47f753f38b8391c8b2710ba44f https://codeload.github.com/moodle/moodle/tar.gz/07e0b772dd712500fb508b6c0515da33f323b1f6 /tmp/src.tar.gz
RUN tar -xzf /tmp/src.tar.gz --strip-components=1 && rm /tmp/src.tar.gz && \
    chown -R www-data:www-data /var/www/html && install -d -m 700 -o www-data -g www-data /var/www/moodledata && \
    echo "max_input_vars=5000" > /usr/local/etc/php/conf.d/arcade.ini && \
    if [ "$APP" = moodle ]; then sed -i "s|/var/www/html|/var/www/html/public|g" /etc/apache2/sites-enabled/000-default.conf; fi
USER www-data
ENV COMPOSER_HOME=/tmp/composer
RUN composer install --no-interaction --no-dev --prefer-dist --no-plugins --no-scripts --optimize-autoloader
USER root
EXPOSE 80
CMD ["apache2-foreground"]
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
