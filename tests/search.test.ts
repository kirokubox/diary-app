import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSearchHits } from "../src/summary";
import type { DiaryEntry } from "../src/types";

const entry = {
  body: "■1. 今日のこと\n・食事：朝はパンを焼いた\nそのあと公園へ行った",
  scratch: "夜は本を読んだ",
  scratchItems: [{ id: "memo", text: "雲の形を見た", createdAt: "2026-01-02T14:32:00+09:00" }],
  tags: ["散歩"],
} as DiaryEntry;

test("振り返りの値は場所を示し、型の記号を抜粋に含めない", () => {
  const hit = buildSearchHits(entry, "パン");
  assert.equal(hit?.first.place, "振り返り › 今日のこと › 食事");
  assert.equal(hit?.first.match, "パン");
  assert.doesNotMatch(`${hit?.first.before}${hit?.first.after}`, /[■・：]/);
});

test("自由文、日記、らくがき、タグの場所を示す", () => {
  assert.equal(buildSearchHits(entry, "公園")?.first.place, "振り返り › 今日のこと");
  assert.equal(buildSearchHits(entry, "本")?.first.place, "日記");
  assert.equal(buildSearchHits(entry, "雲")?.first.place, "らくがき（14:32）");
  assert.deepEqual(buildSearchHits(entry, "散歩")?.first, { place: "タグ", before: "", match: "", after: "" });
});

test("複数箇所を数え、改行をまたぐ語は切り出せない", () => {
  const multiple = { ...entry, scratch: "パンを食べた" };
  assert.equal(buildSearchHits(multiple, "パン")?.more, 1);
  assert.equal(buildSearchHits(entry, "焼いた そのあと"), null);
});

test("見出しと項目名の一致では値の先頭を示す", () => {
  const heading = buildSearchHits(entry, "今日のこと")?.first;
  assert.equal(heading?.place, "振り返り › 今日のこと");
  assert.equal(heading?.after, "朝はパンを焼いた");
  const label = buildSearchHits(entry, "食事")?.first;
  assert.equal(label?.place, "振り返り › 今日のこと › 食事");
  assert.equal(label?.after, "朝はパンを焼いた");
});
