import "./events/activityListener.js";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

try {
  await connectDatabase();

  app.listen(env.PORT, "0.0.0.0", () => {
    console.info(`SupportFlow API listening on port ${env.PORT}`);
  });
} catch (error) {
  console.error("Server startup failed:", error);
  process.exit(1);
}
