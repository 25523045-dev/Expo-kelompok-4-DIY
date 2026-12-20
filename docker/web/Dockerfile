# Web Server Container — JogjaJelajah (Kelompok 4 - Haswa Kost)
# PHP 8.2 + Apache terpisah dari container Database (MySQL)

FROM php:8.2-apache

# Aktifkan ekstensi PDO MySQL agar backend PHP dapat terhubung ke container DB
RUN docker-php-ext-install pdo_mysql \
    && a2enmod rewrite \
    && echo "ServerName localhost" > /etc/apache2/conf-available/servername.conf \
    && a2enconf servername

WORKDIR /var/www/html

# Salin file aplikasi web PABW (tanpa mengubah kode aplikasi)
COPY index.html /var/www/html/index.html
COPY frontend/ /var/www/html/frontend/
COPY backend/ /var/www/html/backend/
COPY assets/ /var/www/html/assets/
COPY data/ /var/www/html/data/

# Pastikan hak akses baca untuk user Apache (www-data)
RUN chown -R www-data:www-data /var/www/html

EXPOSE 80
