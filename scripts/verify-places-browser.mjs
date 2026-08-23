const CDP = "http://localhost:9223";
const APP = "http://localhost:5174/";
const OUT = new URL("../.cache/verify/", import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

let targets;
try {
  targets = await fetch(`${CDP}/json/list`).then((r) => r.json());
} catch {
  throw new Error("Start Edge with --remote-debugging-port=9223 first");
}
const page = targets.find((t) => t.type === "page") ?? targets[0];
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
await sleep(4000);
await send("Runtime.evaluate", {
  expression: `new Promise((resolve) => {
    const tick = () => {
      const btn = document.querySelector("#ok-button");
      if (btn && !btn.disabled) resolve(true);
      else setTimeout(tick, 250);
    };
    tick();
  })`,
  awaitPromise: true,
});

const cases = [
  { name: "India", expect: /INDIA/, file: "place-india.png" },
  { name: "California", expect: /CALIFORNIA/, file: "place-california.png" },
  { name: "Punjab", expect: /PUNJAB/, file: "place-punjab.png" },
  { name: "Lahore", expect: /LAHORE/, file: "place-lahore.png" },
  { name: "London", expect: /LONDON/, file: "place-london.png" },
  { name: "zzzz-not-a-place", expectError: true, file: "place-bad.png" },
];

for (const test of cases) {
  await send("Runtime.evaluate", {
    expression: `(() => {
      const input = document.querySelector("#country-input");
      const form = document.querySelector("#search-form");
      input.value = ${JSON.stringify(test.name)};
      form.requestSubmit();
      return true;
    })()`,
  });
  await sleep(3500);
  const state = await send("Runtime.evaluate", {
    expression: `(() => {
      const error = document.querySelector("#error");
      const callout = document.querySelector(".country-callout");
      return { errorHidden: error.hidden, errorText: error.textContent, callout: callout?.innerText ?? null };
    })()`,
    returnByValue: true,
  });
  const shot = await send("Page.captureScreenshot", { format: "png" });
  const { writeFile, mkdir } = await import("node:fs/promises");
  await mkdir(new URL(".", OUT), { recursive: true });
  await writeFile(new URL(test.file, OUT), Buffer.from(shot.data, "base64"));
  const got = state.result.value;
  const ok = test.expectError
    ? got.errorHidden === false
    : got.errorHidden === true && test.expect.test(got.callout ?? "");
  console.log(`${ok ? "PASS" : "FAIL"} ${test.name} callout=${JSON.stringify(got.callout)} error=${got.errorText}`);
  if (!ok) process.exitCode = 1;
}
ws.close();
