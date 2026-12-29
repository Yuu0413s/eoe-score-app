import { createDb } from "@eoe-score/db";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { validateEnv } from "./env";

export default createApp((unvalidatedEnv) => {
  const env = validateEnv(unvalidatedEnv);
  const db = createDb(env.DATABASE_URL);
  return { db, auth: createAuth(db, env) };
});
