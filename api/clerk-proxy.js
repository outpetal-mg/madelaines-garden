
export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  try {
    const origin = "https://madelaines-garden.vercel.app";
    const proxyUrl = origin + "/__clerk";
    const secretKey = process.env.CLERK_SECRET_KEY;

    if (!secretKey) {
      return res.status(500).json({ error: "Clerk secret missing" });
    }

    const incoming = new URL(req.url, origin);
    const path = incoming.searchParams.get("path");

    if (!path) {
      return res.status(400).json({ error: "Missing path" });
    }

    incoming.searchParams.delete("path");

    const target = new URL(
      "/" + path.replace(/^\/+/, "") + incoming.search,
      "https://frontend-api.clerk.dev"
    );

    const headers = new Headers();

    for (const [key, value] of Object.entries(req.headers)) {
      if (
        value &&
        !["host", "connection", "content-length"].includes(key.toLowerCase())
      ) {
        headers.set(
          key,
          Array.isArray(value) ? value.join(", ") : value
        );
      }
    }

    headers.set("Clerk-Proxy-Url", proxyUrl);
    headers.set("Clerk-Secret-Key", secretKey);

    const clientIp =
      req.headers["x-vercel-forwarded-for"] ||
      req.headers["x-forwarded-for"];

    if (clientIp) {
      headers.set(
        "X-Forwarded-For",
        String(clientIp).split(",")[0].trim()
      );
    }

    let body;

    if (!["GET", "HEAD"].includes(req.method)) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
    }

    const response = await fetch(target, {
      method: req.method,
      headers,
      body,
      redirect: "manual"
    });

    res.statusCode = response.status;

    response.headers.forEach((value, key) => {
      if (
        !["content-encoding", "content-length", "transfer-encoding"].includes(
          key.toLowerCase()
        )
      ) {
        res.setHeader(key, value);
      }
    });

    const location = response.headers.get("location");

    if (location) {
      res.setHeader(
        "Location",
        location.replace(
          "https://frontend-api.clerk.dev",
          proxyUrl
        )
      );
    }

    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("Clerk proxy error:", error);
    res.status(500).json({ error: "Clerk proxy failed" });
  }
}
