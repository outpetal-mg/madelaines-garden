
export const config = {
  api: { bodyParser: false },
};

export default async function handler(req, res) {
  try {
    const origin = "https://madelaines-garden.vercel.app";
    const proxyUrl = origin + "/__clerk";

    const incoming = new URL(req.url, origin);
    const path = incoming.pathname.replace(
      /^\/api\/__clerk/,
      ""
    );
    const target = new URL(
      path + incoming.search,
      "https://frontend-api.clerk.dev"
    );

    const headers = new Headers();

    for (const [key, value] of Object.entries(req.headers)) {
      if (
        value &&
        !["host", "connection", "content-length"].includes(
          key.toLowerCase()
        )
      ) {
        headers.set(
          key,
          Array.isArray(value) ? value.join(", ") : value
        );
      }
    }

    headers.set("Clerk-Proxy-Url", proxyUrl);
    headers.set("Clerk-Secret-Key", process.env.CLERK_SECRET_KEY);

    const forwarded = req.headers["x-forwarded-for"];
    if (forwarded) {
      headers.set(
        "X-Forwarded-For",
        String(forwarded).split(",")[0].trim()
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
      redirect: "manual",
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

    let location = response.headers.get("location");
    if (location) {
      location = location.replace(
        "https://frontend-api.clerk.dev",
        proxyUrl
      );
      res.setHeader("Location", location);
    }

    const data = Buffer.from(await response.arrayBuffer());
    res.end(data);
  } catch (error) {
    console.error("Clerk proxy error:", error);
    res.status(500).json({ error: "Clerk proxy failed" });
  }
}
