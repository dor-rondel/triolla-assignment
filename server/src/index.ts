import { createApp } from "./app.js";
import { resolveDbPath } from "./config.js";
import { openDatabase } from "./db/connection.js";

const port = Number(process.env.PORT) || 3001;
const db = openDatabase(resolveDbPath());

createApp(db).listen(port, () => {
  console.log(`API http://localhost:${port}`);
});
