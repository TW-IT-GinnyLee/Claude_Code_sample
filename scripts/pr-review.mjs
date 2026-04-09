import { query } from "@anthropic-ai/claude-agent-sdk";
import { writeFileSync } from "fs";

const changedFiles = (process.env.CHANGED_FILES || "")
  .split(",")
  .map((f) => f.trim())
  .filter(Boolean);

if (changedFiles.length === 0) {
  writeFileSync("review_output.txt", "No TypeScript/JavaScript files changed.");
  process.exit(0);
}

const fileList = changedFiles.join("\n- ");
let result = "";

for await (const message of query({
  prompt: `你是一個資深工程師，請審查以下變更的檔案，重點關注：
1. 潛在的 bug 或邏輯錯誤
2. 安全性問題（XSS、SQL injection 等）
3. TypeScript 型別問題
4. 效能問題
5. 可讀性與維護性

變更的檔案：
- ${fileList}

請直接讀取這些檔案並給出具體的審查意見，包含行號。
最後給出一個總結：✅ 可以合併 / ⚠️ 建議修改 / ❌ 需要修改後才能合併`,
  options: {
    cwd: process.cwd(),
    allowedTools: ["Read"],
    permissionMode: "default",
    maxTurns: 15,
  },
})) {
  if ("result" in message) {
    result = message.result;
  }
}

const output = `## 🤖 Claude Code Review

${result}

---
*由 Claude Agent SDK 自動產生*`;

writeFileSync("review_output.txt", output);
console.log("Review complete.");
