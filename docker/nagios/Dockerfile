# Monitoring Container — Nagios Core (Kelompok 4 - Haswa Kost)
# Memantau container web-server (PING + HTTP) dan db-server (PING + MySQL Port 3306)

FROM jasonrivers/nagios:latest

# Salin konfigurasi host & service SJK dan normalisasi line-ending LF
COPY conf/sjk-servers.cfg /opt/nagios/etc/objects/sjk-servers.cfg
RUN sed -i 's/\r$//' /opt/nagios/etc/objects/sjk-servers.cfg \
    && chown nagios:nagios /opt/nagios/etc/objects/sjk-servers.cfg \
    && (grep -qxF "cfg_file=/opt/nagios/etc/objects/sjk-servers.cfg" /opt/nagios/etc/nagios.cfg \
        || echo "cfg_file=/opt/nagios/etc/objects/sjk-servers.cfg" >> /opt/nagios/etc/nagios.cfg) \
    && sed -i 's|^\([[:space:]]*cfg_file=.*localhost\.cfg\)|# \1|' /opt/nagios/etc/nagios.cfg \
    && if [ -f /orig/etc/nagios.cfg ]; then \
         mkdir -p /orig/etc/objects && \
         cp /opt/nagios/etc/objects/sjk-servers.cfg /orig/etc/objects/sjk-servers.cfg && \
         (grep -qxF "cfg_file=/opt/nagios/etc/objects/sjk-servers.cfg" /orig/etc/nagios.cfg \
           || echo "cfg_file=/opt/nagios/etc/objects/sjk-servers.cfg" >> /orig/etc/nagios.cfg) && \
         sed -i 's|^\([[:space:]]*cfg_file=.*localhost\.cfg\)|# \1|' /orig/etc/nagios.cfg; \
       fi \
    && /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg

EXPOSE 80
