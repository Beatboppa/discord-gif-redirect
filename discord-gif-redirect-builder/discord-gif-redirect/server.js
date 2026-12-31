const Fastify = require("fastify");
const multipart = require("@fastify/multipart");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const app = Fastify({ logger: true });
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const DATA_DIR = path.join(__dirname, "data");
const GIF_DIR = path.join(DATA_DIR, "gifs");
const DB_FILE = path.join(DATA_DIR, "links.json");

fs.mkdirSync(GIF_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, "{}");

function loadLinks() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return {}; }
}
function saveLinks(links) {
  fs.writeFileSync(DB_FILE, JSON.stringify(links, null, 2));
}
function safeSlug(input) {
  return String(input || "").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}
function validDestination(value) {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}
function isDiscordPreviewBot(ua = "") {
  return /Discordbot|Discord-Webhook|Twitterbot|facebookexternalhit|Slackbot-LinkExpanding/i.test(ua);
}

app.register(multipart, {
  limits: { fileSize: 15 * 1024 * 1024, files: 1 }
});

app.get("/", async (_req, reply) => {
  return reply.type("text/html").send(fs.readFileSync(path.join(__dirname, "public", "index.html")));
});

app.post("/api/links", async (req, reply) => {
  try {
    const parts = req.parts();
    let destination = "";
    let slug = "";
    let gifBuffer = null;

    for await (const part of parts) {
      if (part.type === "file") {
        if (part.fieldname !== "gif") continue;
        if (part.mimetype !== "image/gif") {
          return reply.code(400).send({ error: "Upload a GIF file." });
        }
        gifBuffer = await part.toBuffer();
      } else {
        if (part.fieldname === "destination") destination = part.value;
        if (part.fieldname === "slug") slug = part.value;
      }
    }

    const target = validDestination(destination);
    if (!target) return reply.code(400).send({ error: "Destination must be a valid http:// or https:// URL." });
    if (!gifBuffer) return reply.code(400).send({ error: "Choose a GIF to upload." });

    slug = safeSlug(slug) || crypto.randomBytes(4).toString("hex");
    const links = loadLinks();
    if (links[slug]) return reply.code(409).send({ error: "That short name is already taken. Try another." });

    const filename = `${slug}.gif`;
    fs.writeFileSync(path.join(GIF_DIR, filename), gifBuffer);
    links[slug] = { destination: target, filename, createdAt: new Date().toISOString() };
    saveLinks(links);

    const base = `${req.protocol}://${req.headers.host}`;
    return { slug, url: `${base}/g/${slug}.gif`, destination: target };
  } catch (err) {
    req.log.error(err);
    return reply.code(400).send({ error: "Could not create the GIF link. Check the file and try again." });
  }
});

app.get("/g/:slug.gif", async (req, reply) => {
  const slug = safeSlug(req.params.slug);
  const item = loadLinks()[slug];
  if (!item) return reply.code(404).type("text/plain").send("GIF link not found.");

  // Discord's preview crawler receives the raw GIF. A normal browser visit is redirected.
  if (isDiscordPreviewBot(req.headers["user-agent"])) {
    return reply.header("Content-Type", "image/gif")
      .header("Cache-Control", "public, max-age=300")
      .send(fs.readFileSync(path.join(GIF_DIR, item.filename)));
  }
  return reply.redirect(302, item.destination);
});

app.listen({ port: PORT, host: HOST })
  .then(() => app.log.info(`GIF redirect server listening on http://${HOST}:${PORT}`))
  .catch(err => { app.log.error(err); process.exit(1); });
