export default function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const publishableKey = process.env.CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return res.status(500).json({ error: "Configuration missing" });
  }

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ publishableKey });
}
