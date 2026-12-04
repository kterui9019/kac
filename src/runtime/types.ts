import type { CompiledMeal } from "../domain/types";
import type { Feedback } from "./feedback";
import type { Portion } from "../domain/schema";
import type { Measurement, WeightInput } from "./weight";

export type Observation = "added" | "notAdded" | "unknown" | "omitted";
export type Operation =
  | { action: "pause" | "resume" }
  | {
      action: "startStep" | "startWait" | "hold" | "confirmNotAdded";
      stepId: string;
    }
  | {
      action: "completeStep" | "perform";
      stepId: string;
      confirmation: string;
      weight?: WeightInput;
    }
  | {
      action: "confirmWait";
      safeInterruption?: true;
      stepId: string;
      confirmation: string;
    }
  | {
      action: "correct";
      stepId: string;
      eventId: string;
      observed: Observation;
    }
  | {
      action: "weigh";
      dishId: string;
      ingredientId: string;
      input: WeightInput;
    };
export type Command = Operation & {
  sessionId: string;
  expectedVersion: number;
};
export type StepProgress = {
  state: "pending" | "active" | "waiting" | "done";
  deadline?: number;
};
export type SessionEvent = {
  id: string;
  at: number;
  operation:
    | Operation
    | { action: "startSession"; measuredGrams?: Record<string, number> }
    | { action: "recordFeedback"; feedback: Feedback };
  description: string;
  portions?: Portion[];
};
export type Progress = {
  status: "cooking" | "paused" | "finished";
  steps: Record<string, StepProgress>;
  hold?: { stepId: string; eventId: string };
};
export type Session = Progress & {
  schemaVersion: 1;
  sessionId: string;
  version: number;
  meal: CompiledMeal;
  weights: Record<string, Measurement>;
  events: SessionEvent[];
};
export type Failure =
  | { code: "alreadyCooking"; sessionId: string }
  | { code: "invalid" | "storage" | "stale" | "unreadable"; message: string };
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: Failure };
