import assert from "node:assert/strict";
import { groupPartsToBlocks } from "../lib/editor/group-message-parts";
import {
  adaptChatMessageToParts,
  extractPlainTextForCopy,
} from "../lib/editor/message-parts-adapter";
import { isValidProjectFilePath, resolveSafeProjectPath } from "../lib/editor/path-safety";
import { resolveToolDisplayKind } from "../lib/editor/tool-registry";
import {
  applyAgentEvent,
  createInitialAgentStreamState,
} from "../lib/chat-stream";
import type { ChatMessage } from "../types/chat";
import type { MessagePart } from "../types/message-parts";

console.log("\n🧪 Running Message Parts & Grouping Unit Tests...");

// 1. Empty input & single part
{
  assert.deepEqual(groupPartsToBlocks([], false), []);
  assert.deepEqual(groupPartsToBlocks([], true), []);

  const single = groupPartsToBlocks(
    [{ kind: "text", id: "t1", text: "Hello", state: "streaming" }],
    true,
  );
  assert.equal(single.length, 1);
  assert.equal(single[0].kind, "text");
  assert.equal(single[0].isLive, true);
  console.log("  ✓ Empty input and single part");
}

// 2. Section 5 Row 1: Consecutive read parts -> one read block listing every file
{
  const parts: MessagePart[] = [
    { kind: "read", id: "r1", toolName: "readFile", path: "src/App.tsx", startLine: 1, endLine: 20, state: "output-available" },
    { kind: "read", id: "r2", toolName: "readFile", path: "src/index.css", startLine: 1, endLine: 10, state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].kind, "read-group");
  if (blocks[0].kind === "read-group") {
    assert.equal(blocks[0].label, "Reading files");
    assert.equal(blocks[0].rows.length, 2);
    assert.equal(blocks[0].rows[0].path, "src/App.tsx");
    assert.equal(blocks[0].rows[1].path, "src/index.css");
  }
  console.log("  ✓ Consecutive read parts collapse into one Reading files block");
}

// 3. Section 5 Row 2: Consecutive write parts -> one write block listing every file
{
  const parts: MessagePart[] = [
    { kind: "write", id: "w1", toolName: "writeFile", path: "src/App.tsx", added: 10, removed: 2, hasStats: true, state: "output-available" },
    { kind: "write", id: "w2", toolName: "deleteFile", path: "src/Old.tsx", added: 0, removed: 15, hasStats: true, isDelete: true, state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].kind, "write-group");
  if (blocks[0].kind === "write-group") {
    assert.equal(blocks[0].label, "Writing files");
    assert.equal(blocks[0].rows.length, 2);
    assert.equal(blocks[0].rows[1].added, 0);
    assert.equal(blocks[0].rows[1].removed, 15);
  }
  console.log("  ✓ Consecutive write/delete parts collapse into one Writing files block");
}

// 4. Section 5 Row 3: Text or thought between tool parts closes group
{
  const parts: MessagePart[] = [
    { kind: "read", id: "r1", toolName: "readFile", path: "src/A.tsx", state: "output-available" },
    { kind: "text", id: "t1", text: "Now checking B", state: "done" },
    { kind: "read", id: "r2", toolName: "readFile", path: "src/B.tsx", state: "output-available" },
    { kind: "thought", id: "th1", text: "Thinking", state: "done" },
    { kind: "read", id: "r3", toolName: "readFile", path: "src/C.tsx", state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ["read-group", "text", "read-group", "thought", "read-group"],
  );
  console.log("  ✓ Text and thought between tool parts close active group");
}

// 5. Section 5 Row 4: Read -> write -> read -> write produces separate blocks in order
{
  const parts: MessagePart[] = [
    { kind: "text", id: "t1", text: "Inspecting entry", state: "done" },
    { kind: "read", id: "r1", toolName: "readFile", path: "src/App.tsx", startLine: 1, endLine: 5, state: "output-available" },
    { kind: "text", id: "t2", text: "Updating entry", state: "done" },
    { kind: "write", id: "w1", toolName: "writeFile", path: "src/App.tsx", added: 4, removed: 1, hasStats: true, state: "output-available" },
    { kind: "text", id: "t3", text: "Checking styles", state: "done" },
    { kind: "read", id: "r2", toolName: "readFile", path: "src/index.css", startLine: 2, endLine: 10, state: "output-available" },
    { kind: "text", id: "t4", text: "Updating styles", state: "done" },
    { kind: "write", id: "w2", toolName: "writeFile", path: "src/index.css", added: 8, removed: 0, hasStats: true, state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ["text", "read-group", "text", "write-group", "text", "read-group", "text", "write-group"],
  );
  console.log("  ✓ Read, write, read, write with explanation text stays in exact order");
}

// 6. Section 5 Row 5: Adjacent text chunks merged into one text block
{
  const parts: MessagePart[] = [
    { kind: "text", id: "t1", text: "Hello ", state: "done" },
    { kind: "text", id: "t2", text: "world!", state: "streaming" },
  ];
  const blocks = groupPartsToBlocks(parts, true);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].kind, "text");
  if (blocks[0].kind === "text") {
    assert.equal(blocks[0].text, "Hello world!");
    assert.equal(blocks[0].isLive, true);
  }
  console.log("  ✓ Adjacent text chunks merge into one block");
}

// 7. Section 5 Row 6: Same file written twice in one run -> one row with summed added/removed
{
  const parts: MessagePart[] = [
    { kind: "write", id: "w1", toolName: "writeFile", path: "src/App.tsx", added: 5, removed: 2, hasStats: true, state: "output-available" },
    { kind: "write", id: "w2", toolName: "writeFile", path: "src/Card.tsx", added: 12, removed: 0, hasStats: true, state: "output-available" },
    { kind: "write", id: "w3", toolName: "writeFile", path: "src/App.tsx", added: 3, removed: 4, hasStats: true, state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.equal(blocks.length, 1);
  if (blocks[0].kind === "write-group") {
    assert.equal(blocks[0].rows.length, 2);
    assert.equal(blocks[0].rows[0].path, "src/App.tsx");
    assert.equal(blocks[0].rows[0].added, 8);
    assert.equal(blocks[0].rows[0].removed, 6);
    assert.equal(blocks[0].rows[1].path, "src/Card.tsx");
  }
  console.log("  ✓ Same file written twice in one run sums added/removed at arrival position");
}

// 8. Section 5 Rows 7 & 8: Same file + same range deduped; different ranges kept separate
{
  const parts: MessagePart[] = [
    { kind: "read", id: "r1", toolName: "readFile", path: "src/App.tsx", startLine: 2, endLine: 10, state: "output-available" },
    { kind: "read", id: "r2", toolName: "readFile", path: "src/App.tsx", startLine: 2, endLine: 10, state: "output-available" },
    { kind: "read", id: "r3", toolName: "readFile", path: "src/App.tsx", startLine: 25, endLine: 40, state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.equal(blocks.length, 1);
  if (blocks[0].kind === "read-group") {
    assert.equal(blocks[0].rows.length, 2);
    assert.equal(blocks[0].rows[0].startLine, 2);
    assert.equal(blocks[0].rows[0].endLine, 10);
    assert.equal(blocks[0].rows[1].startLine, 25);
    assert.equal(blocks[0].rows[1].endLine, 40);
  }
  console.log("  ✓ Same file/range deduplicated; different ranges remain separate rows");
}

// 9. Section 5 Row 9: Step-start boundary closes active group
{
  const parts: MessagePart[] = [
    { kind: "read", id: "r1", toolName: "readFile", path: "src/A.tsx", state: "output-available" },
    { kind: "step-start", id: "s1" },
    { kind: "read", id: "r2", toolName: "readFile", path: "src/B.tsx", state: "output-available" },
  ];
  const blocks = groupPartsToBlocks(parts, false);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].kind, "read-group");
  assert.equal(blocks[1].kind, "read-group");
  console.log("  ✓ Step-start acts as a group boundary");
}

// 10. 100 parts + live block guarantee + arrival order on out-of-order completion
{
  const parts: MessagePart[] = [];
  for (let i = 0; i < 100; i++) {
    parts.push({
      kind: i % 2 === 0 ? "read" : "write",
      id: `p-${i}`,
      toolName: i % 2 === 0 ? "readFile" : "writeFile",
      path: `src/file-${i}.tsx`,
      added: 1,
      removed: 0,
      hasStats: true,
      state: i === 99 ? "input-available" : "output-available",
    });
  }
  const blocks = groupPartsToBlocks(parts, true);
  assert.equal(blocks.length, 100);
  assert.ok(blocks.slice(0, 99).every((b) => !b.isLive), "earlier blocks must not be live");
  assert.equal(blocks[99].isLive, true, "only final block is live while streaming");

  // Out-of-order completion: second read finishes before first read, order remains arrival order
  const parallelReads = groupPartsToBlocks(
    [
      { kind: "read", id: "r-first", toolName: "readFile", path: "src/First.tsx", state: "input-available" },
      { kind: "read", id: "r-second", toolName: "readFile", path: "src/Second.tsx", state: "output-available" },
    ],
    true,
  );
  if (parallelReads[0]?.kind === "read-group") {
    assert.equal(parallelReads[0].rows[0].path, "src/First.tsx");
    assert.equal(parallelReads[0].rows[1].path, "src/Second.tsx");
  }
  console.log("  ✓ 100 parts, live-only final block, and arrival order verified");
}

// 11. Adapter + applyAgentEvent interleaved stream + legacy fallback + unknown tools
{
  let stream = createInitialAgentStreamState();
  stream = applyAgentEvent(stream, { type: "phase_start", phase: "thinking" }, 1000);
  stream = applyAgentEvent(stream, { type: "phase_delta", phase: "thinking", text: "Planning" }, 1100);
  stream = applyAgentEvent(stream, { type: "phase_end", phase: "thinking" }, 3100);
  stream = applyAgentEvent(stream, { type: "phase_start", phase: "text" }, 3200);
  stream = applyAgentEvent(stream, { type: "phase_delta", phase: "text", text: "First I will read App." }, 3300);
  stream = applyAgentEvent(stream, { type: "phase_start", phase: "tool_use", tool: "readFile src/App.tsx" }, 3400);
  stream = applyAgentEvent(stream, { type: "phase_delta", phase: "tool_use", text: "#L2-10" }, 3500);
  stream = applyAgentEvent(stream, { type: "phase_end", phase: "tool_use" }, 3600);
  stream = applyAgentEvent(stream, { type: "phase_start", phase: "text" }, 3700);
  stream = applyAgentEvent(stream, { type: "phase_delta", phase: "text", text: "Now I will update App." }, 3800);
  stream = applyAgentEvent(stream, { type: "phase_start", phase: "tool_use", tool: "writeFile src/App.tsx" }, 3900);
  stream = applyAgentEvent(stream, { type: "phase_delta", phase: "tool_use", text: "+4 -1" }, 4000);
  stream = applyAgentEvent(stream, { type: "phase_end", phase: "tool_use" }, 4100);
  stream = applyAgentEvent(stream, { type: "done", reason: "completed", retryable: false }, 4200);

  const msg: ChatMessage = {
    id: "m1",
    role: "assistant",
    content: stream.content,
    reasoning: stream.reasoning,
    reasoningDuration: stream.reasoningDuration,
    traceSteps: stream.traceSteps,
    parts: stream.parts,
    completedAt: stream.completedAt,
    timestamp: new Date(1000).toISOString(),
  };

  const adapted = adaptChatMessageToParts(msg, { isStreaming: false });
  const blocks = groupPartsToBlocks(adapted, false);
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ["thought", "text", "read-group", "text", "write-group"],
  );
  assert.equal(
    extractPlainTextForCopy(adapted),
    "First I will read App.\n\nNow I will update App.",
  );

  // Legacy message with <think> and <file> tags and no parts/traceSteps
  const legacyMsg: ChatMessage = {
    id: "legacy-1",
    role: "assistant",
    content: `<think>Consider layout</think>\nBuilt the card.\n<file path="src/Card.tsx">\nexport const Card = () => <div />;\n</file>`,
    timestamp: new Date(1000).toISOString(),
  };
  const legacyBlocks = groupPartsToBlocks(adaptChatMessageToParts(legacyMsg), false);
  assert.deepEqual(
    legacyBlocks.map((b) => b.kind),
    ["thought", "text", "write-group"],
  );
  if (legacyBlocks[1].kind === "text") {
    assert.equal(legacyBlocks[1].text, "Built the card.");
  }

  // Unrecognized tool + malformed message never throw
  assert.equal(resolveToolDisplayKind("mysteryTool"), "unknown-tool");
  assert.equal(resolveToolDisplayKind(undefined), "unknown-tool");
  assert.deepEqual(adaptChatMessageToParts(null), []);
  const unknownMsg: ChatMessage = {
    id: "unk-1",
    role: "assistant",
    content: "Done.",
    traceSteps: [
      { id: "s1", phase: "tool_use", tool: "customSearch query", text: "ok", startedAt: 1, endedAt: 2 },
    ],
    timestamp: new Date(1000).toISOString(),
  };
  const unkBlocks = groupPartsToBlocks(adaptChatMessageToParts(unknownMsg), false);
  assert.ok(unkBlocks.some((b) => b.kind === "unknown-tool"));
  console.log("  ✓ Interleaved timeline, copy text filtering, legacy fallback, and unknown tools");
}

// 12. Path safety validation
{
  assert.equal(isValidProjectFilePath("src/App.tsx"), true);
  assert.equal(isValidProjectFilePath("../secret.txt"), false);
  assert.equal(isValidProjectFilePath("/etc/passwd"), false);
  assert.equal(isValidProjectFilePath("src\\App.tsx"), false);
  assert.equal(isValidProjectFilePath("javascript:alert(1)"), false);
  assert.equal(isValidProjectFilePath("manifest.json"), false);
  assert.equal(
    resolveSafeProjectPath("./src/App.tsx", { "src/App.tsx": "ok" }).existsInProject,
    true,
  );
  assert.equal(
    resolveSafeProjectPath("./src/Deleted.tsx", { "src/App.tsx": "ok" }).existsInProject,
    false,
  );
  console.log("  ✓ Path safety validation rejects traversal and unsafe paths");
}

console.log("\n✅ All Message Parts & Grouping Unit Tests Passed!\n");
