import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ASSAF_PENALTY,
  chooseDiscardToTake,
  getAllowedDiscardIds,
  getHandSum,
  isValidDrop,
  recycleDiscardPile,
} from "./yanivRules.js";

const card = (id, suit, rank) => ({ id, suit, rank });

describe("yaniv rules", () => {
  it("accepts a single card, same-rank groups, and same-suit runs", () => {
    assert.equal(isValidDrop([card("c7", "♣", 7)]), true);
    assert.equal(
      isValidDrop([
        card("h5", "♥", 5),
        card("s5", "♠", 5),
        card("d5", "♦", 5),
      ]),
      true
    );
    assert.equal(
      isValidDrop([
        card("c3", "♣", 3),
        card("c4", "♣", 4),
        card("c5", "♣", 5),
      ]),
      true
    );
  });

  it("uses jokers to complete a run but rejects mixed suits", () => {
    assert.equal(
      isValidDrop([
        card("c3", "♣", 3),
        card("joker-1", "joker", 0),
        card("c5", "♣", 5),
      ]),
      true
    );
    assert.equal(
      isValidDrop([
        card("c3", "♣", 3),
        card("h4", "♥", 4),
        card("c5", "♣", 5),
      ]),
      false
    );
  });

  it("scores face cards as ten and jokers as zero", () => {
    assert.equal(
      getHandSum([
        card("s13", "♠", 13),
        card("h10", "♥", 10),
        card("joker-2", "joker", 0),
        card("d4", "♦", 4),
      ]),
      24
    );
  });

  it("allows taking only edge cards from a long discarded set", () => {
    assert.deepEqual(getAllowedDiscardIds(["a", "b", "c", "d"]), ["a", "d"]);
    assert.deepEqual(getAllowedDiscardIds(["a", "b"]), ["a", "b"]);
  });

  it("keeps the visible discard cards when recycling the pile", () => {
    const discardPile = [
      card("old-1", "♣", 2),
      card("shown-1", "♥", 9),
      card("shown-2", "♦", 9),
      card("old-2", "♠", 4),
    ];
    const recycled = recycleDiscardPile(discardPile, ["shown-1", "shown-2"]);

    assert.deepEqual(
      recycled.discardPile.map((item) => item.id),
      ["shown-1", "shown-2"]
    );
    assert.deepEqual(
      recycled.deck.map((item) => item.id).sort(),
      ["old-1", "old-2"]
    );
  });

  it("chooses a useful discard card when it improves the future hand", () => {
    const handAfterDrop = [
      card("c3", "♣", 3),
      card("c4", "♣", 4),
      card("h9", "♥", 9),
      card("s12", "♠", 12),
    ];
    const discard = card("c5", "♣", 5);

    assert.equal(
      chooseDiscardToTake(handAfterDrop, [discard], getHandSum(handAfterDrop))?.id,
      "c5"
    );
  });

  it("uses the configured Assaf penalty value", () => {
    assert.equal(ASSAF_PENALTY, 30);
  });
});
