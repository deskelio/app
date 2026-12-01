#!/usr/bin/env bash
set -euo pipefail
docker network create nodus-smoke
docker run -d --name backend --network nodus-smoke node:24-bookworm-slim node --input-type=module -e '
  import {createServer} from "node:http";
  import {createHash} from "node:crypto";
  const server=createServer((req,res)=>res.end(req.url));
  server.on("upgrade",(req,socket)=>{
    const accept=createHash("sha1").update(req.headers["sec-websocket-key"]+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "+accept+"\r\n\r\n");
    socket.on("data", data => { if ((data[0] & 15) === 8) socket.end(Buffer.from([0x88, 0])); });
  });
  server.listen(3000,"0.0.0.0");'
docker run --rm --network nodus-smoke --entrypoint nginx "$IMAGE" -t
docker run -d --name web --network nodus-smoke -p 127.0.0.1:8080:8080 "$IMAGE"
curl --fail --silent --show-error --retry 20 --retry-all-errors --retry-delay 1 --connect-timeout 2 --max-time 5 --output /dev/null http://127.0.0.1:8080/health
curl --fail --silent --show-error --retry 20 --retry-all-errors --retry-delay 1 --connect-timeout 2 --max-time 5 --output /dev/null http://127.0.0.1:8080/api/smoke
curl --fail --silent http://127.0.0.1:8080/auth/login | grep -qi '<!doctype html>'
test "$(curl --fail --silent http://127.0.0.1:8080/api/smoke)" = '/api/smoke'
test "$(curl --fail --silent http://127.0.0.1:8080/public/images/smoke)" = '/public/images/smoke'
node --input-type=module -e '
  const timeout=setTimeout(()=>{console.error("WebSocket proxy timed out");process.exit(1)},10000);
  const socket=new WebSocket("ws://127.0.0.1:8080/?v=1&encoding=json");
  socket.addEventListener("open",()=>{clearTimeout(timeout);console.log("WebSocket proxy connected");socket.close()});
  socket.addEventListener("error",()=>{clearTimeout(timeout);process.exit(1)});'
