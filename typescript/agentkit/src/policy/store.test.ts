import { InMemoryPolicyStore } from "./store";

describe("InMemoryPolicyStore", () => {
  let store: InMemoryPolicyStore;

  beforeEach(() => {
    store = new InMemoryPolicyStore();
    jest.clearAllMocks();
  });

  describe("get/set", () => {
    it("should return null for unknown keys", async () => {
      expect(await store.get("nonexistent")).toBeNull();
    });

    it("should store and retrieve values", async () => {
      await store.set("key1", "value1");
      expect(await store.get("key1")).toBe("value1");
    });

    it("should overwrite existing values", async () => {
      await store.set("key1", "value1");
      await store.set("key1", "value2");
      expect(await store.get("key1")).toBe("value2");
    });
  });

  describe("TTL", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("should return value before TTL expires", async () => {
      await store.set("key1", "value1", 1000);
      jest.advanceTimersByTime(500);
      expect(await store.get("key1")).toBe("value1");
    });

    it("should return null after TTL expires", async () => {
      await store.set("key1", "value1", 1000);
      jest.advanceTimersByTime(1001);
      expect(await store.get("key1")).toBeNull();
    });

    it("should store values without TTL indefinitely", async () => {
      await store.set("key1", "value1");
      jest.advanceTimersByTime(999999999);
      expect(await store.get("key1")).toBe("value1");
    });
  });

  describe("increment", () => {
    it("should increment from zero for new keys", async () => {
      const result = await store.increment("counter");
      expect(result).toBe(1);
      expect(await store.get("counter")).toBe("1");
    });

    it("should increment existing values", async () => {
      await store.set("counter", "5");
      const result = await store.increment("counter");
      expect(result).toBe(6);
    });

    it("should support custom increment amounts", async () => {
      await store.set("counter", "10");
      const result = await store.increment("counter", 5);
      expect(result).toBe(15);
    });

    it("should reset expired keys on increment", async () => {
      jest.useFakeTimers();
      await store.set("counter", "100", 500);
      jest.advanceTimersByTime(501);
      const result = await store.increment("counter");
      expect(result).toBe(1);
      jest.useRealTimers();
    });

    it("should preserve existing TTL on increment", async () => {
      jest.useFakeTimers();
      await store.set("counter", "5", 2000);
      jest.advanceTimersByTime(500);
      await store.increment("counter");
      jest.advanceTimersByTime(1501);
      // TTL was 2000ms from original set, we're now at 2001ms total
      expect(await store.get("counter")).toBeNull();
      jest.useRealTimers();
    });
  });
});
