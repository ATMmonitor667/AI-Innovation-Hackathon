"use client";

import { HEAPSORT_STORY } from "@/lib/lesson/stories/heapsort-story";
import { IBP_STORY } from "@/lib/lesson/stories/ibp-story";
import { HeapStage } from "./HeapStage";
import { IbpStage } from "./IbpStage";
import { StoryPlayer } from "./StoryPlayer";
import { StorySummary } from "./StorySummary";

/** The Watch tab's story videos, each with its written summary underneath. */
export function IbpStoryVideo({ practiceHref, checked }: { practiceHref: string; checked: boolean }) {
  return (
    <>
      <StoryPlayer story={IBP_STORY} Stage={IbpStage} practiceHref={practiceHref} checked={checked} />
      {checked && <StorySummary summary={IBP_STORY.summary} />}
    </>
  );
}

export function HeapsortStoryVideo({ practiceHref }: { practiceHref: string }) {
  return (
    <>
      <StoryPlayer story={HEAPSORT_STORY} Stage={HeapStage} practiceHref={practiceHref} />
      <StorySummary summary={HEAPSORT_STORY.summary} />
    </>
  );
}
