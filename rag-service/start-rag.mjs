import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ragDir = path.dirname(fileURLToPath(import.meta.url));
const ragPort = String(process.env.RAG_PORT || "8001").trim() || "8001";
const venvPythonWin = path.join(ragDir, ".venv", "Scripts", "python.exe");
const venvPythonPosix = path.join(ragDir, ".venv", "bin", "python");

let cmd;
let args;
if (fs.existsSync(venvPythonWin)) {
  cmd = venvPythonWin;
  args = ["-X", "faulthandler", "-m", "uvicorn", "src.rag.app:app", "--host", "127.0.0.1", "--port", ragPort];
} else if (fs.existsSync(venvPythonPosix)) {
  cmd = venvPythonPosix;
  args = ["-X", "faulthandler", "-m", "uvicorn", "src.rag.app:app", "--host", "127.0.0.1", "--port", ragPort];
} else {
  cmd = "uv";
  args = ["run", "--offline", "python", "-X", "faulthandler", "-m", "uvicorn", "src.rag.app:app", "--host", "127.0.0.1", "--port", ragPort];
}

const child = spawn(cmd, args, {
  cwd: ragDir,
  stdio: "inherit",
  env: {
    ...process.env,
    PYTHONFAULTHANDLER: "1",
    OMP_NUM_THREADS: "1",
    OPENBLAS_NUM_THREADS: "1",
    MKL_NUM_THREADS: "1",
  },
});

const shutdown = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

child.on("exit", (code, signal) => {
  if (signal) {
    console.error(`[start-rag] exited due to signal ${signal}`);
  } else if (code && code !== 0) {
    console.error(`[start-rag] exited with code ${code}`);
  }
  process.exit(code ?? 0);
});
