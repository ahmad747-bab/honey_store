const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const test = require("node:test");
const { randomUUID } = require("node:crypto");

const serverPath = path.join(__dirname, "serve.js");
const staticRoot = path.resolve(__dirname, "..", "static-build");
const basePath = "/static-safety-test";

async function getAvailablePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const address = listener.address();
  if (!address || typeof address === "string") {
    listener.close();
    throw new Error("Could not determine an available test port.");
  }
  const { port } = address;
  await new Promise((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

function request(port, requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const outgoing = http.request(
      {
        host: "127.0.0.1",
        port,
        path: requestPath,
        method: "GET",
        headers,
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    outgoing.once("error", reject);
    outgoing.end();
  });
}

test("static server confines file reads and ignores unapproved manifest platforms", async (t) => {
  const rootExisted = fs.existsSync(staticRoot);
  fs.mkdirSync(staticRoot, { recursive: true });

  const fixtureName = `serve-test-${randomUUID()}`;
  const fixtureDirectory = path.join(staticRoot, fixtureName);
  const outsideDirectory = path.join(
    path.dirname(staticRoot),
    `${path.basename(staticRoot)}-outside-${randomUUID()}`,
  );
  fs.mkdirSync(fixtureDirectory, { recursive: true });
  fs.mkdirSync(outsideDirectory, { recursive: true });

  const safeContent = "static-root-file";
  const outsideContent = "outside-root-secret";
  fs.writeFileSync(path.join(fixtureDirectory, "safe.txt"), safeContent);
  fs.writeFileSync(path.join(outsideDirectory, "secret.txt"), outsideContent);
  fs.symlinkSync(
    outsideDirectory,
    path.join(fixtureDirectory, "escape"),
    "dir",
  );

  const port = await getAvailablePort();
  const server = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: String(port),
      BASE_PATH: basePath,
    },
    stdio: "ignore",
  });

  t.after(async () => {
    server.kill("SIGTERM");
    await new Promise((resolve) => {
      if (server.exitCode !== null) return resolve();
      server.once("exit", resolve);
      setTimeout(resolve, 2_000).unref();
    });
    fs.rmSync(fixtureDirectory, { recursive: true, force: true });
    fs.rmSync(outsideDirectory, { recursive: true, force: true });
    if (!rootExisted) fs.rmSync(staticRoot, { recursive: true, force: true });
  });

  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(
        `Static server exited early with code ${server.exitCode}.`,
      );
    }
    try {
      const response = await request(port, `${basePath}/`);
      if (response.status === 200) {
        ready = true;
        break;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  assert.equal(ready, true, "static server should start for the isolated test");

  const safeResponse = await request(
    port,
    `${basePath}/${fixtureName}/safe.txt`,
  );
  assert.equal(safeResponse.status, 200);
  assert.equal(safeResponse.body, safeContent);

  const symlinkResponse = await request(
    port,
    `${basePath}/${fixtureName}/escape/secret.txt`,
  );
  assert.equal(symlinkResponse.status, 403);
  assert.equal(symlinkResponse.body.includes(outsideContent), false);

  const traversalResponse = await request(
    port,
    `${basePath}/${fixtureName}/%2e%2e/${path.basename(outsideDirectory)}/secret.txt`,
  );
  assert.notEqual(traversalResponse.status, 200);
  assert.equal(traversalResponse.body.includes(outsideContent), false);

  const unapprovedManifest = await request(port, `${basePath}/manifest`, {
    "expo-platform": "../../etc/passwd",
  });
  assert.notEqual(unapprovedManifest.status, 200);
  assert.equal(unapprovedManifest.body.includes("root:"), false);
});
