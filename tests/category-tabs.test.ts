import { expect, test } from "bun:test";
import { scrollDirectionDistance } from "../src/components/scroll-reveal";

test("scroll direction accumulates movement and resets on reversal", () => {
	expect(scrollDirectionDistance(-4, -4)).toBe(-8);
	expect(scrollDirectionDistance(-20, 2)).toBe(2);
	expect(scrollDirectionDistance(3, 5)).toBe(8);
});
