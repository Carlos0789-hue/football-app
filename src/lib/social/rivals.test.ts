import { describe, expect, it } from "vitest";
import type { Challenge } from "@/app/actions/friends";
import { rivalsFrom } from "./rivals";

const c = (opponentName: string, status: Challenge["status"], result: Challenge["result"]): Challenge => ({
  id: Math.random().toString(), matchId: "m", matchLabel: "A – B", kickoff: 0, mySide: "1", mySideName: "A",
  opponentName, iAmChallenger: true, stake: 100, status, result,
});

describe("rivals", () => {
  it("counts wins, losses, draws and open challenges per friend", () => {
    const r = rivalsFrom([c("marco", "settled", "won"), c("marco", "settled", "lost"), c("marco", "settled", "won"), c("elena", "pending", null), c("marco", "void", null)]);
    expect(r[0]).toEqual({ username: "marco", won: 2, lost: 1, drawn: 0, open: 0 });
    expect(r[1]).toEqual({ username: "elena", won: 0, lost: 0, drawn: 0, open: 1 });
  });
});
