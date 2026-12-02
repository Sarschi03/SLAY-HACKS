"use client";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useAction, useMutation, useQuery } from "convex/react";
import { X, Plus, Trash2, LoaderCircle } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import {
  dailyBudget,
  goalInputSchema,
  localDay,
  XP,
  type GoalInput,
  type GoalPlan,
} from "@/lib/planning";
import type { ReactionEvent } from "@/lib/reactions";
import { usePetName } from "./pet-name-context";

export function errorMessage(error: unknown) {
  if (error instanceof z.ZodError)
    return error.issues[0]?.message ?? "Please check the goal details.";
  if (
    error &&
    typeof error === "object" &&
    "data" in error &&
    typeof error.data === "string"
  )
    return error.data;
  return error instanceof Error
    ? error.message
    : "Something didn't save. Please try again.";
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="planner-dialog"
      aria-labelledby="planner-title"
      onCancel={onClose}
    >
      <header className="dialog-heading">
        <h2 id="planner-title">{title}</h2>
        <button
          aria-label="Close planner"
          className="close-dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function GoalFields({
  value,
  onChange,
}: {
  value: GoalInput;
  onChange: (value: GoalInput) => void;
}) {
  const set = <K extends keyof GoalInput>(key: K, v: GoalInput[K]) =>
    onChange({ ...value, [key]: v });
  return (
    <div className="goal-fields">
      <label className="field-wide">
        Goal title
        <input
          required
          maxLength={120}
          value={value.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="What would you love to work towards?"
        />
      </label>
      <label className="field-wide">
        Description
        <textarea
          maxLength={2000}
          value={value.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="What would success look like?"
          rows={3}
        />
      </label>
      <label className="field-wide">
        Your starting point
        <textarea
          maxLength={1000}
          value={value.startingPoint}
          onChange={(e) => set("startingPoint", e.target.value)}
          placeholder="Experience, what you've tried, or where you're beginning"
          rows={2}
        />
      </label>
      <label>
        Deadline <span>(optional)</span>
        <input
          type="date"
          value={value.deadline ?? ""}
          onChange={(e) => set("deadline", e.target.value || null)}
        />
      </label>
      <label>
        Minutes available per day
        <input
          type="number"
          min={5}
          max={480}
          required
          value={value.availableMinutes}
          onChange={(e) => set("availableMinutes", Number(e.target.value))}
        />
      </label>
      <label>
        Motivation
        <select
          value={value.motivation}
          onChange={(e) => set("motivation", Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} · {["Very low", "Low", "Okay", "Good", "High"][n - 1]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Energy
        <select
          value={value.energy}
          onChange={(e) => set("energy", Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} · {["Very low", "Low", "Okay", "Good", "High"][n - 1]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Priority
        <select
          value={value.priority}
          onChange={(e) =>
            set("priority", e.target.value as GoalInput["priority"])
          }
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
    </div>
  );
}
export function PlanEditor({
  value,
  onChange,
  budget,
  tiny = false,
}: {
  value: GoalPlan;
  onChange: (plan: GoalPlan) => void;
  budget: number;
  tiny?: boolean;
}) {
  const petName = usePetName();
  const tasks = value.milestones.flatMap((m) => m.tasks);
  function update(
    mi: number,
    ti: number,
    patch: Partial<GoalPlan["milestones"][number]["tasks"][number]>,
  ) {
    onChange({
      ...value,
      milestones: value.milestones.map((m, i) =>
        i === mi
          ? {
              ...m,
              tasks: m.tasks.map((t, j) => (j === ti ? { ...t, ...patch } : t)),
            }
          : m,
      ),
    });
  }
  function remove(mi: number, ti: number) {
    const removed = value.milestones[mi].tasks[ti].key;
    onChange({
      ...value,
      milestones: value.milestones
        .map((m, i) => ({
          ...m,
          tasks: (i === mi ? m.tasks.filter((_, j) => j !== ti) : m.tasks).map(
            (t) => ({
              ...t,
              dependencies: t.dependencies.filter((d) => d !== removed),
            }),
          ),
        }))
        .filter((m) => m.tasks.length),
    });
  }
  return (
    <div className="plan-preview">
      <p className="plan-encouragement">{value.encouragement}</p>
      {value.notes && <p className="plan-notes">{value.notes}</p>}
      {value.suggestedDeadline && (
        <p className="plan-notes">
          Suggested deadline: {value.suggestedDeadline}
        </p>
      )}
      <p className="field-help">
        Review every step before saving. Your daily budget is {budget} minutes.{" "}
        {tiny
          ? "Splitting keeps the original task's total XP."
          : "Dependencies must be finished first."}
      </p>
      {value.milestones.map((m, mi) => (
        <fieldset className="milestone-preview" key={m.key}>
          <legend>Milestone {mi + 1}</legend>
          <label>
            Milestone title
            <input
              maxLength={120}
              value={m.title}
              onChange={(e) =>
                onChange({
                  ...value,
                  milestones: value.milestones.map((item, i) =>
                    i === mi ? { ...item, title: e.target.value } : item,
                  ),
                })
              }
            />
          </label>
          <p className="field-help">{m.description}</p>
          {m.tasks.map((t, ti) => (
            <div className="preview-task" key={t.key}>
              <div className="preview-task-title">
                <label>
                  Task
                  <input
                    maxLength={200}
                    value={t.title}
                    onChange={(e) => update(mi, ti, { title: e.target.value })}
                  />
                </label>
                <button
                  aria-label={`Remove step: ${t.title}`}
                  onClick={() => remove(mi, ti)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <div className="preview-task-fields">
                <label>
                  Minutes
                  <input
                    type="number"
                    min={1}
                    max={Math.min(budget, tiny ? 15 : 60)}
                    value={t.estimatedMinutes}
                    onChange={(e) =>
                      update(mi, ti, {
                        estimatedMinutes: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Difficulty
                  <select
                    value={t.difficulty}
                    onChange={(e) =>
                      update(mi, ti, {
                        difficulty: e.target.value as typeof t.difficulty,
                      })
                    }
                  >
                    <option>easy</option>
                    <option>medium</option>
                    <option>hard</option>
                  </select>
                </label>
                <label>
                  Suggested date
                  <input
                    type="date"
                    min={localDay()}
                    value={t.suggestedDate}
                    onChange={(e) =>
                      update(mi, ti, { suggestedDate: e.target.value })
                    }
                  />
                </label>
              </div>
              <label className="dependency-label">
                Finish these first
                <select
                  multiple
                  value={t.dependencies}
                  onChange={(e) =>
                    update(mi, ti, {
                      dependencies: Array.from(e.target.selectedOptions).map(
                        (o) => o.value,
                      ),
                    })
                  }
                  size={Math.min(3, Math.max(1, tasks.length - 1))}
                >
                  {tasks
                    .filter((d) => d.key !== t.key)
                    .map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.title}
                      </option>
                    ))}
                </select>
              </label>
              <span className="field-help">
                {tiny
                  ? "Part of the original reward"
                  : `${XP[t.difficulty]} XP for ${petName}`}
              </span>
            </div>
          ))}
          <button
            className="text-button"
            onClick={() => {
              const key = `step_${crypto.randomUUID().slice(0, 8)}`;
              onChange({
                ...value,
                milestones: value.milestones.map((item, i) =>
                  i === mi
                    ? {
                        ...item,
                        tasks: [
                          ...item.tasks,
                          {
                            key,
                            title: "",
                            estimatedMinutes: Math.min(10, budget),
                            difficulty: "easy",
                            suggestedDate: m.suggestedDate,
                            dependencies: [],
                          },
                        ],
                      }
                    : item,
                ),
              });
            }}
            disabled={m.tasks.length >= 12 || (tiny && tasks.length >= 8)}
          >
            <Plus size={14} />
            Add a step
          </button>
        </fieldset>
      ))}
    </div>
  );
}
export function GoalPlanner({
  owner,
  onClose,
  onEvents,
  existing,
  resume,
}: {
  owner: string;
  onClose: () => void;
  onEvents: (events: ReactionEvent[]) => void;
  existing?: Doc<"goals">;
  resume?: Doc<"planDrafts">;
}) {
  const initial: GoalInput =
    resume?.input ??
    (existing
      ? {
          title: existing.title,
          description: existing.description,
          deadline: existing.deadline,
          startingPoint: existing.startingPoint,
          availableMinutes: existing.availableMinutes,
          motivation: existing.motivation,
          energy: existing.energy,
          priority: existing.priority,
        }
      : {
          title: "",
          description: "",
          deadline: null,
          startingPoint: "",
          availableMinutes: 30,
          motivation: 3,
          energy: 3,
          priority: "medium",
        });
  const [input, setInput] = useState(initial),
    [draftId, setDraftId] = useState<Id<"planDrafts"> | undefined>(resume?._id),
    [preview, setPreview] = useState<GoalPlan | undefined>(resume?.plan),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const loadedDraft = useRef<string | undefined>(resume?._id);
  const request = useRef(crypto.randomUUID()),
    manualRequest = useRef(crypto.randomUUID()),
    inflight = useRef(false);
  const generate = useAction(api.ai.generateGoalPlan),
    approve = useMutation(api.planning.approveGoal),
    create = useMutation(api.goals.create),
    edit = useMutation(api.goals.edit);
  const draft = useQuery(
    api.planning.draft,
    draftId ? { owner, id: draftId } : "skip",
  );
  async function run(kind: "generate" | "save" | "manual" | "regenerate") {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setError("");
    try {
      const valid = goalInputSchema.parse(input);
      if (kind === "generate" || kind === "regenerate") {
        if (kind === "regenerate") request.current = crypto.randomUUID();
        const id = await generate({
          owner,
          input: valid,
          today: localDay(),
          requestId: request.current,
        });
        setDraftId(id);
      } else if (existing) {
        await edit({ owner, id: existing._id, input: valid });
        onClose();
      } else if (kind === "manual") {
        const result = await create({
          owner,
          input: valid,
          requestId: manualRequest.current,
        });
        onEvents(result.events);
        onClose();
      } else if (draftId && preview) {
        const result = await approve({ owner, id: draftId, plan: preview });
        onEvents(result.events);
        onClose();
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (draft?.plan && loadedDraft.current !== draft._id) {
      loadedDraft.current = draft._id;
      setPreview(draft.plan);
    }
  }, [draft?._id, draft?.plan]);
  return (
    <Modal
      title={
        existing
          ? "Edit your goal"
          : preview
            ? "Make this plan yours"
            : "A goal, one little step at a time"
      }
      onClose={onClose}
    >
      {!preview ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(existing ? "save" : "generate");
          }}
        >
          <GoalFields
            value={input}
            onChange={(value) => {
              setInput(value);
              request.current = crypto.randomUUID();
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button className="primary-button" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="spinning" size={17} />
                  Preparing…
                </>
              ) : existing ? (
                "Save changes"
              ) : (
                "Generate a plan"
              )}
            </button>
            {!existing && (
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() => run("manual")}
              >
                Save goal without a plan
              </button>
            )}
          </div>
          {!existing && (
            <p className="field-help">
              Your goal details are sent to OpenAI to prepare a plan. Nothing
              becomes a task until you approve it. Today's check-in helps set
              the pace.
            </p>
          )}
        </form>
      ) : (
        <>
          <PlanEditor
            value={preview}
            onChange={setPreview}
            budget={dailyBudget(draft?.input ?? input)}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button
              className="primary-button"
              disabled={busy || !preview.milestones.length}
              onClick={() => run("save")}
            >
              {busy ? "Saving…" : "Approve and add to my tasks"}
            </button>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => run("regenerate")}
            >
              Regenerate
            </button>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => {
                setPreview(undefined);
                setDraftId(undefined);
                request.current = crypto.randomUUID();
              }}
            >
              Change goal details
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
export function TinyPlanner({
  owner,
  task,
  onClose,
  onEvents,
}: {
  owner: string;
  task: { _id: string; title: string };
  onClose: () => void;
  onEvents: (events: ReactionEvent[]) => void;
}) {
  const [draftId, setDraftId] = useState<Id<"planDrafts">>(),
    [preview, setPreview] = useState<GoalPlan>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const loadedDraft = useRef<string | undefined>(undefined);
  const request = useRef(crypto.randomUUID()),
    inflight = useRef(false);
  const generate = useAction(api.ai.breakIntoTinySteps),
    approve = useMutation(api.planning.approveTinySteps),
    draft = useQuery(
      api.planning.draft,
      draftId ? { owner, id: draftId } : "skip",
    );
  const availableDrafts = useQuery(api.planning.drafts, { owner });
  useEffect(() => {
    const saved = availableDrafts?.find(
      (d) => d.kind === "tiny" && d.taskId === task._id,
    );
    if (!draftId && saved) setDraftId(saved._id);
  }, [availableDrafts, draftId, task._id]);
  useEffect(() => {
    if (draft?.plan && loadedDraft.current !== draft._id) {
      loadedDraft.current = draft._id;
      setPreview(draft.plan);
    }
  }, [draft?._id, draft?.plan]);
  async function run(save = false, regenerate = false) {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setError("");
    try {
      if (save && draftId && preview) {
        const result = await approve({ owner, id: draftId, plan: preview });
        onEvents(result.events);
        onClose();
      } else {
        if (regenerate) request.current = crypto.randomUUID();
        setDraftId(
          await generate({
            owner,
            requestId: request.current,
            today: localDay(),
            taskId: task._id as Id<"tasks">,
          }),
        );
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal title="Let's make it smaller" onClose={onClose}>
      <p className="field-help">{task.title}</p>
      {preview ? (
        <PlanEditor
          value={preview}
          onChange={setPreview}
          budget={dailyBudget(draft!.input)}
          tiny
        />
      ) : (
        <p className="field-help">
          We'll find a few manageable steps. Your completed work and earned
          rewards stay safe. The original task will be kept as a parent, and its
          XP is shared between the steps.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button
          className="primary-button"
          disabled={busy || (!!preview && !preview.milestones.length)}
          onClick={() => run(!!preview)}
        >
          {busy ? (
            <>
              <LoaderCircle size={17} className="spinning" />
              Preparing…
            </>
          ) : preview ? (
            "Approve these smaller steps"
          ) : (
            "Find tiny steps"
          )}
        </button>
        {preview && (
          <button
            className="text-button"
            disabled={busy}
            onClick={() => run(false, true)}
          >
            Regenerate
          </button>
        )}
      </div>
    </Modal>
  );
}
