"use server";

import { auth } from "@clerk/nextjs/server";

import { buildCssForClasses } from "./css";

/** CSS for classes the editor's page doesn't have CSS for yet. */
export async function cssForClasses(classNames: string[]): Promise<string> {
  await auth.protect();
  if (!Array.isArray(classNames)) return "";
  return buildCssForClasses(classNames.filter((name): name is string => typeof name === "string"));
}
