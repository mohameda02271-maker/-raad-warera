FROM eclipse-mosquitto:2
COPY mosquitto.conf.template /etc/mosquitto/mosquitto.conf.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 8080
ENTRYPOINT ["/entrypoint.sh"]
