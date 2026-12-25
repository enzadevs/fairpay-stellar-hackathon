import { expect, test } from "vitest";
import { limiter, readBody } from "./limit";

const from = (ip: string) => new Request("http://x", { headers: { "x-forwarded-for": ip } });

test("stops one visitor without stopping others, and everybody when there are too many", () => {
  const tooMany = limiter(2, 4);
  // the made-up first address does not help
  expect(["9.9.9.1, 1.1.1.1", "9.9.9.2, 1.1.1.1", "9.9.9.3, 1.1.1.1"].map((ip) => tooMany(from(ip)))).toEqual([
    false,
    false,
    true,
  ]);
  for (let i = 0; i < 10; i++) tooMany(from("1.1.1.1"));
  expect(["2.2.2.2", "3.3.3.3", "4.4.4.4"].map((ip) => tooMany(from(ip)))).toEqual([false, false, true]);
});

test("reads small bodies and refuses big ones", async () => {
  const post = (body: string) => new Request("http://x", { method: "POST", body });
  expect(await readBody(post("héllo"), 10)).toBe("héllo");
  expect(await readBody(post("x".repeat(11)), 10)).toBeUndefined();
});
