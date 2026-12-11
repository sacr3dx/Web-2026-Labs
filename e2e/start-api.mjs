import { spawn } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

const require = createRequire(import.meta.url)
const packagePath =
  require.resolve("json-server/package.json")
const directory = mkdtempSync(join(tmpdir(), "notes-e2e-"))
const database = join(directory, "db.json")
writeFileSync(
  database,
  JSON.stringify({
    users: [
      {
        id: "e2e-user",
        email: "e2e@example.com",
        password: "e2e-password",
      },
    ],
    notes: [],
  })
)

const server = spawn(
  process.execPath,
  [
    join(dirname(packagePath), "lib/bin.js"),
    database,
    "--host",
    "127.0.0.1",
    "--port",
    process.env.NOTES_TEST_API_PORT,
  ],
  { stdio: "inherit" }
)

process.once("SIGTERM", () => server.kill("SIGTERM"))
server.once("exit", (code) => {
  rmSync(directory, { recursive: true, force: true })
  process.exitCode = code ?? 0
})
