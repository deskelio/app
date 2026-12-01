#!/usr/bin/env bash
set -euo pipefail
docker run --rm --entrypoint node "$IMAGE" --input-type=module -e "import sharp from 'sharp'; import * as argon2 from 'argon2'; await sharp({create:{width:1,height:1,channels:3,background:'#ffffff'}}).png().toBuffer(); const hash=await argon2.hash('smoke'); if(!await argon2.verify(hash,'smoke'))process.exit(1);"
docker network create nodus-smoke
docker run -d --name db --network nodus-smoke \
  -e POSTGRES_USER=smoke -e POSTGRES_PASSWORD=smoke -e POSTGRES_DB=smoke postgres:18-alpine
ready=false
for attempt in $(seq 1 30); do
  if docker exec db pg_isready -h 127.0.0.1 -U smoke -d smoke; then ready=true; break; fi
  sleep 1
done
test "$ready" = true
docker run -d --name backend --network nodus-smoke -p 127.0.0.1:3000:3000 \
  -e NODE_ENV=production -e PORT=3000 -e DB_HOST=db -e DB_PORT=5432 \
  -e DB_USERNAME=smoke -e DB_PASSWORD=smoke -e DB_DATABASE=smoke \
  -e DB_AUTO_SYNC=false -e JWT_SECRET=ci-smoke-not-for-production "$IMAGE"
curl --fail --silent --show-error --retry 30 --retry-all-errors --retry-delay 1 --connect-timeout 2 --max-time 5 --output /dev/null http://127.0.0.1:3000/health
