import { afterEach, expect, test, vi } from "vitest";
import OfflineStatus from "../../src/pwa";

const status = vi.fn<(message: string) => void>();
const waiting = vi.fn<(value: boolean) => void>();
let cleanup: (() => void) | undefined;

// Run the production effect without a DOM or a real browser's scheduling.
vi.mock("react", () => ({
  useState: (initial: string | boolean) => [initial, typeof initial === "string" ? status : waiting],
  useEffect: (effect: () => (() => void) | undefined) => { cleanup = effect(); },
}));

class WorkerStub extends EventTarget {
  state = "activated";
  replies: ((ready: boolean) => void)[] = [];
  postMessage(message: string, [port]: MessagePort[]) {
    expect(message).toBe("CACHE_STATUS");
    const receive = port.onmessage!;
    this.replies.push(ready => receive.call(port, new MessageEvent("message", { data: { ready } })));
  }
}

async function mount(controlled = true, state = "activated") {
  vi.useFakeTimers();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("window", { isSecureContext: true, setTimeout, clearTimeout });
  vi.stubGlobal("MessageChannel", class {
    port1 = { close: vi.fn() };
    port2 = this.port1;
  });
  const worker = new WorkerStub();
  worker.state = state;
  const registration = Object.assign(new EventTarget(), {
    active: worker, installing: null as WorkerStub | null, waiting: null as WorkerStub | null,
  });
  const serviceWorker = Object.assign(new EventTarget(), {
    register: async () => registration, ready: Promise.resolve(registration),
    controller: controlled ? worker : null,
  });
  vi.stubGlobal("navigator", { serviceWorker });
  OfflineStatus();
  await vi.advanceTimersByTimeAsync(0);
  return { worker, registration, serviceWorker };
}

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const ready = "Ready for offline play on this device.";

test("SQ-38 AC-01: a complete active cache cannot certify an uncontrolled page", async () => {
  const { worker, serviceWorker } = await mount(false);
  worker.replies.forEach(reply => reply(true));
  expect(status).not.toHaveBeenCalledWith(ready);
  await vi.advanceTimersByTimeAsync(8000);
  expect(status).toHaveBeenLastCalledWith(expect.stringMatching(/stay online and reload/i));
  serviceWorker.controller = worker;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  worker.replies.at(-1)!(true);
  expect(status).toHaveBeenLastCalledWith(ready);
});

test("SQ-38 AC-01: discard late cache results across control changes and recover", async () => {
  const { worker, registration, serviceWorker } = await mount();
  const stale = worker.replies.at(-1)!;
  const next = new WorkerStub();
  registration.active = serviceWorker.controller = next;
  stale(true);
  expect(status).not.toHaveBeenCalledWith(ready);
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  next.replies.at(-1)!(false);
  expect(status).toHaveBeenLastCalledWith(expect.stringMatching(/incomplete.*reload/i));
  serviceWorker.controller = null;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  serviceWorker.controller = next;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  next.replies.at(-1)!(true);
  await vi.advanceTimersByTimeAsync(8000);
  expect(status).toHaveBeenLastCalledWith(ready);
  serviceWorker.controller = null;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  expect(status).not.toHaveBeenLastCalledWith(ready);
});

test("SQ-38 AC-01: an expired cache check cannot supersede retry guidance", async () => {
  const { worker } = await mount();
  await vi.advanceTimersByTimeAsync(8000);
  worker.replies.at(-1)!(true);
  expect(status).toHaveBeenLastCalledWith(expect.stringMatching(/stay online and reload/i));
});

test("SQ-38 AC-01: unavailable service workers leave online play available", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("navigator", {});
  OfflineStatus();
  expect(status).toHaveBeenLastCalledWith(expect.stringMatching(/unavailable.*online.*HTTPS/i));
});

test("SQ-38 AC-01: unmount cancels pending results, listeners and deadlines", async () => {
  const { worker, serviceWorker } = await mount();
  const late = worker.replies.at(-1)!;
  cleanup!();
  cleanup = undefined;
  status.mockClear();
  late(true);
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  await vi.advanceTimersByTimeAsync(8000);
  expect(status).not.toHaveBeenCalled();
});

test("SQ-38 AC-01: wait for activation and ignore an older check of the same worker", async () => {
  const { worker, serviceWorker } = await mount(true, "activating");
  expect(worker.replies).toHaveLength(0);
  worker.state = "activated";
  worker.dispatchEvent(new Event("statechange"));
  const older = worker.replies.at(-1)!;
  serviceWorker.controller = null;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  serviceWorker.controller = worker;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  worker.replies.at(-1)!(true);
  older(false);
  expect(status).toHaveBeenLastCalledWith(ready);
});

test("SQ-38 AC-03: a waiting update must not certify or replace the current page", async () => {
  const { worker, registration } = await mount();
  worker.replies.at(-1)!(true);
  const update = new WorkerStub();
  update.state = "installing";
  registration.installing = update;
  registration.dispatchEvent(new Event("updatefound"));
  registration.installing = null;
  registration.waiting = update;
  update.state = "installed";
  update.dispatchEvent(new Event("statechange"));
  expect(waiting).toHaveBeenLastCalledWith(true);
  expect(update.replies).toHaveLength(0);
  expect(status).toHaveBeenLastCalledWith(ready);
});
