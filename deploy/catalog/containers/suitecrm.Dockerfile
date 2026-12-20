FROM docker.io/library/composer@sha256:87eb088fe4f5fdd68c9774105352631ec6f822400ef2569dbc47fd8c52441416 AS composer
FROM docker.io/library/php@sha256:f09435151844f537f1a1effbd2168fa455c16e1033fa7699871d917915cb28c8
ARG APP=suitecrm
COPY --from=composer /usr/bin/composer /usr/local/bin/composer
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libfreetype6-dev libjpeg62-turbo-dev libpng-dev libicu-dev libzip-dev libonig-dev libxml2-dev libcurl4-openssl-dev libldap-dev && \
    docker-php-ext-configure gd --with-freetype --with-jpeg && \
    docker-php-ext-install -j2 gd intl zip pdo_mysql mysqli soap exif bcmath && \
    a2enmod rewrite && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
ADD --checksum=sha256:0f7b6b502abac5af6bad732c1fb237d33ef3af4fcf9b2378015af2971d57e5db https://codeload.github.com/SuiteCRM/SuiteCRM/tar.gz/d6bca97a0159ec019a969b86eca32affab3beb7c /tmp/src.tar.gz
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
