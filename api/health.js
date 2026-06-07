export default function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  return response.status(200).json({
    ok: true,
    deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
    deepseekModel: process.env.DEEPSEEK_MODEL || "deepseek-v4-flash",
    firebaseConfigured: Boolean(
      process.env.FIREBASE_API_KEY &&
      process.env.FIREBASE_AUTH_DOMAIN &&
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_APP_ID
    )
  });
}
