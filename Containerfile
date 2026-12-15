# MSClassic hub as a container (roadmap H1). Build from the web-apps folder:  docker build -f Containerfile -t msc-hub:dev .
# Code only: no database, captures or game data are baked in; they come from the volumes in compose.yaml.
FROM node:26-slim

ENV NODE_ENV=production \
    PORT=8770 \
    SUITE_HOST=0.0.0.0 \
    MSC_DATA_ROOT=/var/lib/msc

WORKDIR /app
# only what the hub imports: the shared layer, the apps folder (the hub mounts its sibling apps) and the port map
COPY shared ./shared
COPY msclassic/apps ./msclassic/apps
COPY msclassic/docs ./msclassic/docs

# the node image ships a non-root "node" user; the data folders are owned by it and are the only writable places
RUN mkdir -p /var/lib/msc /app/msclassic/apps/hub/data && chown -R node:node /var/lib/msc /app/msclassic/apps/hub/data
USER node
WORKDIR /app/msclassic/apps/hub

EXPOSE 8770
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:8770/__health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["node", "server.mjs"]
