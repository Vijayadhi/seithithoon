FROM clamav/clamav:1.5.5

USER root
RUN apk add --no-cache nodejs

WORKDIR /scanner
COPY scanner.mjs start.sh ./
RUN chmod 0555 /scanner/start.sh && chmod 0444 /scanner/scanner.mjs

ENV PORT=8080 \
    CLAMD_HOST=127.0.0.1 \
    CLAMD_PORT=3310 \
    MAX_SCAN_BYTES=10485760

EXPOSE 8080
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/scanner/start.sh"]
