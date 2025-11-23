import { buildApp } from "./app.js";

const port = process.env.PORT ? Number(process.env.PORT) : 3000;
const app = buildApp();

app.listen(port, () => {
  console.log(`Telecom Cart XAPI running on http://localhost:${port}`);
});
