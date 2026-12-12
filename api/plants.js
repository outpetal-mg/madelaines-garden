import { list, put } from "@vercel/blob";
import { verifyToken, createClerkClient } from "@clerk/backend";

const ADMIN_EMAIL = "outpetal@gmail.com";
const FILE_NAME = "plants.json";
const SITE_URL = "https://madelaines-garden.vercel.app";

async function authorize(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token || !process.env.CLERK_SECRET_KEY) {
    return false;
  }

  try {
    const claims = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
      authorizedParties: [SITE_URL],
    });

    const clerk = createClerkClient({
      secretKey: process.env.CLERK_SECRET_KEY,
    });

    const user = await clerk.users.getUser(claims.sub);

    return user.emailAddresses.some(
      (email) =>
        email.emailAddress.toLowerCase() === ADMIN_EMAIL &&
        email.verification?.status === "verified"
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const { blobs } = await list({
        prefix: FILE_NAME,
        limit: 1,
      });

      if (!blobs.length) {
        return res.status(200).json({
          plants: null,
          settings: null,
        });
      }

      const response = await fetch(blobs[0].url);
      if (!response.ok) {
        throw new Error("Could not read saved catalog");
      }

      return res.status(200).json(await response.json());
    }

    if (req.method === "PUT") {
      if (!(await authorize(req))) {
        return res.status(403).json({
          error: "Access denied",
        });
      }

      const data =
        typeof req.body === "string"
          ? JSON.parse(req.body)
          : req.body;

      if (!data || !Array.isArray(data.plants)) {
        return res.status(400).json({
          error: "Invalid catalog data",
        });
      }

      if (data.plants.length > 500) {
        return res.status(400).json({
          error: "Too many plants",
        });
      }

      await put(FILE_NAME, JSON.stringify({
        plants: data.plants,
        settings: data.settings || {},
      }), {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });

      return res.status(200).json({
        success: true,
      });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({
      error: "Method not allowed",
    });
  } catch (error) {
    console.error("Plants API error:", error);
    return res.status(500).json({
      error: "Server error",
    });
  }
}
