import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  effects: [],
  refs: [],
  mountMap: null,
  controller: null,
}));

vi.mock("react", () => ({
  forwardRef: render => ({ render }),
  useEffect: effect => { mocks.effects.push(effect); },
  useImperativeHandle: (ref, createHandle) => Object.assign(ref, createHandle()),
  useRef: initialValue => ({ current: mocks.refs.length ? mocks.refs.shift() : initialValue }),
  useState: initialValue => [initialValue, vi.fn()],
}));

vi.mock("react/jsx-runtime", () => ({
  jsx: (type, props) => ({ type, props }),
  jsxs: (type, props) => ({ type, props }),
}));

vi.mock("../mapLifecycle.ts", () => ({ mountMap: (...args) => mocks.mountMap(...args) }));

beforeEach(() => {
  vi.resetModules();
  mocks.effects = [];
  mocks.refs = [];
  mocks.controller = {
    update: vi.fn(),
    selectTerritory: vi.fn(),
    dispose: vi.fn(),
  };
  mocks.mountMap = vi.fn(() => mocks.controller);
});

/** Verifies the React ref forwards selection to the controller and unmount cleanup disposes it. */
test("ItalyMap exposes ref.selectTerritory and disposes its controller on unmount", async () => {
  const container = { id: "map-container" };
  mocks.refs = [container, null];
  const { default: ItalyMap } = await import("../ItalyMap.tsx");
  const ref = { current: null };
  const props = { regionSelection: true };

  ItalyMap.render(props, ref);
  assert.equal(typeof ref.selectTerritory, "function");
  assert.equal(mocks.effects.length, 2);

  const cleanup = mocks.effects[0]();
  mocks.effects[1]();
  assert.equal(mocks.mountMap.mock.calls.length, 1);
  assert.equal(mocks.mountMap.mock.calls[0][0], container);
  assert.equal(typeof mocks.mountMap.mock.calls[0][1], "function");
  assert.deepEqual(mocks.controller.update.mock.calls, [[props]]);

  const territory = { level: "regions", id: "19" };
  ref.selectTerritory(territory);
  assert.deepEqual(mocks.controller.selectTerritory.mock.calls, [[territory]]);

  cleanup();
  assert.equal(mocks.controller.dispose.mock.calls.length, 1);
});
