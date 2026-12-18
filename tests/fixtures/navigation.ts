import type { Page } from "@playwright/test";

type PracticeDestination = "Explore worlds" | "Vision practice" | "Read the Move" | "Daily adventure" | "Daily Puzzles" | "Play: Mini Chess League";
type Input = "click" | "tap";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

export async function openPractice(page: Page, destination: PracticeDestination, input: Input = "click") {
  await button(page, "Practice")[input]();
  await button(page, destination)[input]();
}

export async function openJournal(page: Page, input: Input = "click") {
  await button(page, "Treasure")[input]();
  await button(page, "Practice journal")[input]();
}
