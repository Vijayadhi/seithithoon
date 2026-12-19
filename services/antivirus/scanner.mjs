import crypto from "node:crypto";
import http from "node:http";
import net from "node:net";

const port = Number(process.env.PORT || 8080);
const clamHost = process.env.CLAMD_HOST || "127.0.0.1";
const clamPort = Number(process.env.CLAMD_PORT || 3310);
const secret = process.env.SCAN_SHARED_SECRET || "";
const maxBytes = Number(process.env.MAX_SCAN_BYTES || 10 * 1024 * 1024);
const allowedSkewSeconds = 300;
const seen = new Map();

if (secret.length < 32) {
  console.error("SCAN_SHARED_SECRET must contain at least 32 characters.");
  process.exit(1);
}

function json(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function safeEqualHex(actual, expected) {
  if (!/^[a-f\d]{64}$/i.test(actual || "")) return false;
  return crypto.timingSafeEqual(
    Buffer.from(actual, "hex"),
    Buffer.from(expected, "hex"),
  );
}

function preauthenticate(request) {
  const timestampText = request.headers["x-scan-timestamp"];
  const nonce = request.headers["x-scan-nonce"];
  const authorization = request.headers["x-scan-authorization"];
  if (!/^[a-f\d]{32}$/i.test(nonce || "")) return false;
  const signature = request.headers["x-scan-signature"];
  const timestamp = Number(timestampText);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(timestamp) || Math.abs(now - timestamp) > allowedSkewSeconds)
    return false;
  const expectedAuthorization = crypto
    .createHmac("sha256", secret)
    .update(`auth.${timestampText}.${nonce}`)
    .digest("hex");
  return safeEqualHex(authorization, expectedAuthorization) &&
    /^[a-f\d]{64}$/i.test(signature || "") &&
    !seen.has(nonce);
}

function authenticateBody(request, body) {
  const timestampText = request.headers["x-scan-timestamp"];
  const nonce = request.headers["x-scan-nonce"];
  const signature = request.headers["x-scan-signature"];
  const digest = crypto.createHash("sha256").update(body).digest("hex");
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestampText}.${nonce}.${digest}`)
    .digest("hex");
  if (!safeEqualHex(signature, expected) || seen.has(nonce)) return false;
  seen.set(nonce, Math.floor(Date.now() / 1000) + allowedSkewSeconds);
  return true;
}

function scanWithClam(buffer) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: clamHost, port: clamPort });
    let result = "";
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      error ? reject(error) : resolve(value);
    };
    socket.setTimeout(60000);
    socket.on("timeout", () => finish(new Error("ClamAV timed out")));
    socket.on("error", (error) => finish(error));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let offset = 0; offset < buffer.length; offset += 65536) {
        const chunk = buffer.subarray(offset, offset + 65536);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.end(Buffer.alloc(4));
    });
    socket.on("data", (chunk) => {
      result += chunk.toString("utf8");
      if (result.length > 4096) finish(new Error("Invalid ClamAV response"));
    });
    socket.on("end", () => {
      if (result.includes("stream: OK")) return finish(null, { clean: true });
      if (result.includes(" FOUND")) return finish(null, { clean: false });
      finish(new Error("ClamAV did not return a scan result"));
    });
  });
}

setInterval(() => {
  const now = Math.floor(Date.now() / 1000);
  for (const [nonce, expires] of seen) {
    if (expires <= now) seen.delete(nonce);
  }
}, 60000).unref();

const server = http.createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health")
    return json(response, 200, { status: "ok" });
  if (request.method !== "POST" || request.url !== "/scan")
    return json(response, 404, { error: "Not found" });
  if (request.headers["content-type"] !== "application/octet-stream")
    return json(response, 415, { error: "Unsupported content type" });

  const declared = Number(request.headers["content-length"]);
  if (!Number.isInteger(declared) || declared < 1 || declared > maxBytes)
    return json(response, 413, { error: "Invalid file size" });
  if (!preauthenticate(request))
    return json(response, 401, { error: "Unauthorized" });

  const chunks = [];
  let received = 0;
  request.on("data", (chunk) => {
    received += chunk.length;
    if (received > maxBytes) request.destroy();
    else chunks.push(chunk);
  });
  request.on("end", async () => {
    if (received !== declared)
      return json(response, 400, { error: "Incomplete request" });
    const body = Buffer.concat(chunks);
    if (!authenticateBody(request, body))
      return json(response, 401, { error: "Unauthorized" });
    try {
      const result = await scanWithClam(body);
      return result.clean
        ? json(response, 200, { clean: true })
        : json(response, 422, { clean: false });
    } catch (error) {
      console.error("Scan failed:", error.message);
      return json(response, 503, { error: "Scanner unavailable" });
    }
  });
});

server.requestTimeout = 95000;
server.headersTimeout = 10000;
server.listen(port, "0.0.0.0", () =>
  console.log(`Antivirus gateway listening on port ${port}`),
);
