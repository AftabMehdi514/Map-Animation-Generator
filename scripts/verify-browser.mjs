const CDP = "http://localhost:9223";
const APP = "http://localhost:5174/";
const OUT = new URL("../.cache/verify/", import.meta.url);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function cdpSend(ws, id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const onMessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== id) return;
      ws.removeEventListener("message", onMessage);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    };
    ws.addEventListener("message", onMessage);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

const targets = await fetch(`${CDP}/json/list`).then((r) => r.json());
const page = targets.find((t) => t.type === "page") ?? targets[0];
if (!page?.webSocketDebuggerUrl) throw new Error("No CDP page target");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});

let nextId = 1;
const send = (method, params) => cdpSend(ws, nextId++, method, params);

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: APP });
await sleep(2500);

const ready = await send("Runtime.evaluate", {
  expression: `new Promise((resolve) => {
    const tick = () => {
      const btn = document.querySelector("#ok-button");
      if (btn && !btn.disabled) resolve(true);
      else setTimeout(tick, 200);
    };
    tick();
  })`,
  awaitPromise: true,
});
if (!ready.result?.value) throw new Error("Search form never became ready");

const cases = [
  { name: "India", file: "india.png", expectError: false },
  { name: "USA", file: "usa.png", expectError: false },
  { name: "United States", file: "united-states.png", expectError: false },
  { name: "UK", file: "uk.png", expectError: false },
  { name: "Singapore", file: "singapore.png", expectError: false },
  { name: "zzzz-not-a-country", file: "bad-name.png", expectError: true },
];

for (const test of cases) {
  await send("Runtime.evaluate", {
    expression: `(() => {
      const input = document.querySelector("#country-input");
      const form = document.querySelector("#search-form");
      input.value = ${JSON.stringify(test.name)};
      input.dispatchEvent(new Event("input", { bubbles: true }));
      form.requestSubmit();
      return true;
    })()`,
  });
  await sleep(2200);
  const state = await send("Runtime.evaluate", {
    expression: `(() => {
      const error = document.querySelector("#error");
      const callout = document.querySelector(".country-callout");
      return {
        errorHidden: error.hidden,
        errorText: error.textContent,
        callout: callout ? callout.textContent : null,
      };
    })()`,
    returnByValue: true,
  });
  const shot = await send("Page.captureScreenshot", { format: "png" });
  const file = new URL(test.file, OUT);
  await (await import("node:fs/promises")).writeFile(file, Buffer.from(shot.data, "base64"));
  const got = state.result.value;
  const ok = test.expectError
    ? got.errorHidden === false && /not found/i.test(got.errorText)
    : got.errorHidden === true && typeof got.callout === "string";
  console.log(`${ok ? "PASS" : "FAIL"} ${test.name} errorHidden=${got.errorHidden} error="${got.errorText}" callout=${got.callout} shot=${test.file}`);
  if (!ok) process.exitCode = 1;
}

ws.close();
