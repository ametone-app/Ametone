import type { Story } from "@/api";
import { navigate } from "@/app/router";
import { openStatsList } from "../statsList";
import { isStudy, storyListTitle } from "./look";

export function openStory(s: Story) {
  if (isStudy(s)) return navigate("study");
  openStatsList({ title: storyListTitle(s), icon: s.icon, ids: s.ids, detail: s.detail, section: "Stories" });
}
