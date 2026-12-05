import { describe, expect, it } from "vitest";
import { leaksAnswer } from "@/lib/tutor/leak-check";

describe("leak check", () => {
  it("flags a transcript that contains the corrected line", () => {
    expect(leaksAnswer("Try writing 1/2 x e^{2x} - 1/4 e^{2x} + C", ["1/2 x e^{2x} - 1/4 e^{2x}"])).toBe(true);
  });
  it("passes a question that doesn't give the answer away", () => {
    expect(leaksAnswer("What sign goes in front of the integral?", ["1/2 x e^{2x} - 1/4 e^{2x}"])).toBe(false);
  });
});
