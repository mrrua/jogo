import assert from "node:assert/strict";
import { test } from "node:test";
import { unlocksFromHistory } from "./achievements";

let n = 0;
function game(day: number, winner: string, loser: string) {
  n += 1;
  return {
    id: `g${n}`,
    gameId: "catan",
    playedAt: new Date(Date.UTC(2026, 0, day, 19)),
    outcomeMode: "winner",
    players: [
      { memberId: winner, isWinner: true, team: null },
      { memberId: loser, isWinner: false, team: null },
    ],
  };
}
const has = (games: ReturnType<typeof game>[], memberId: string, ruleId: string) =>
  unlocksFromHistory(games).find((u) => u.memberId === memberId && u.ruleId === ruleId)?.sessionId;

test("an undone or corrected win takes its achievement with it", () => {
  const first = game(1, "ana", "ben");
  const second = game(2, "ben", "ana");
  assert.equal(has([first, second], "ana", "first_win"), first.id);
  assert.equal(has([second], "ana", "first_win"), undefined);
  assert.equal(has([second], "ben", "first_win"), second.id);
});

test("a game is judged only on the games before it", () => {
  const lost = game(1, "ben", "ana");
  const wins = [game(5, "ana", "ben"), game(6, "ana", "ben"), game(7, "ana", "ben")];
  assert.equal(has([lost, ...wins], "ana", "streak_3"), wins[2]!.id);
  // A loss added in the middle later on breaks the run.
  assert.equal(has([lost, wins[0]!, game(5, "ben", "ana"), wins[1]!, wins[2]!], "ana", "streak_3"), undefined);
});
