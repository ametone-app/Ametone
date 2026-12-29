// The page's address stays the same at every start (DSK-05): what it keeps (offline music, settings) belongs to that address.
// When another program holds the port, the backend takes a free one and only the connection is led there.
const http = require("node:http");
const net = require("node:net");

function tryPort(want) {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(want, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

/** A port for a first start, below those the system hands out by itself, so other programs rarely take it. */
async function newPort() {
  for (let i = 0; i < 20; i++) {
    const p = await tryPort(20000 + Math.floor(Math.random() * 10000)).catch(() => 0);
    if (p) return p;
  }
  return tryPort(0);
}

/** `saved`: the page's port, or null at a first start. `home`: the page's port, `port`: the one the backend gets. */
async function ports(saved) {
  const home = saved ?? await newPort();
  return { home, port: await tryPort(home).catch(() => tryPort(0)) };
}

let relay = null; // the server the page's connections go through while its port is taken
let to = { home: 0, port: 0 };

/** Hands a request on as it came; the page's own address is the backend, every other one is itself. */
function pass(req, res) {
  let u;
  try { u = new URL(req.url); } catch { res.writeHead(400).end(); return; }
  if (!["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)) { res.writeHead(403).end(); return; }
  const own = u.hostname === "127.0.0.1" && Number(u.port) === to.home;
  const out = http.request({ host: u.hostname.replace(/^\[|\]$/g, ""), port: own ? to.port : u.port || 80, path: u.pathname + u.search, method: req.method, headers: req.headers }, (answer) => {
    res.writeHead(answer.statusCode, answer.rawHeaders);
    res.flushHeaders();
    answer.pipe(res);
    answer.on("error", () => res.destroy());
  });
  out.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
  res.on("close", () => out.destroy());
  req.pipe(out);
}

/** Leads the page to its backend. Straight there while the port is its own. */
async function lead(session, home, port) {
  to = { home, port };
  if (home === port) {
    if (!relay) return;
    relay.close();
    relay = null;
    await session.setProxy({ mode: "system" });
  } else if (!relay) {
    relay = http.createServer(pass);
    relay.requestTimeout = 0; // a long upload
    await new Promise((r) => relay.listen(0, "127.0.0.1", r));
    // Only addresses on this computer go through it: `*` leaves out all, <-loopback> takes those back in.
    await session.setProxy({ mode: "fixed_servers", proxyRules: `http=127.0.0.1:${relay.address().port}`, proxyBypassRules: "*;<-loopback>" });
  }
  await session.closeAllConnections();
}

module.exports = { ports, lead };
