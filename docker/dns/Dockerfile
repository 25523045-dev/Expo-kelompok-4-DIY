# DNS Resolver Container (Bonus SJK) — Kelompok 4 (Haswa Kost)
# Menggunakan Alpine Linux + dnsmasq untuk domain lokal kelompok4.sjk.local

FROM alpine:3.20

RUN apk add --no-cache dnsmasq

COPY dnsmasq.conf /etc/dnsmasq.conf
RUN sed -i 's/\r$//' /etc/dnsmasq.conf

EXPOSE 53/udp 53/tcp

CMD ["dnsmasq", "-k", "--conf-file=/etc/dnsmasq.conf"]
