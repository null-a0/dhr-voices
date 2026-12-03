// The one place that decides where data lives: Firestore, or this browser in demo mode.
import { DEMO_MODE } from "@/config/app";
import { demoRepositories } from "./demo";
import { firestoreRepositories } from "./firestore";
import type { Repositories } from "./types";

export const repositories: Repositories = DEMO_MODE ? demoRepositories : firestoreRepositories;

export type * from "./types";
