"use client";

import dynamic from "next/dynamic";
import {
  ConvexProvider,
  ConvexReactClient,
  useMutation,
  useQuery,
} from "convex/react";
import { CSSProperties, FormEvent, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  Cookie,
  Moon,
  Plus,
  Sparkles,
  Trash2,
  Scissors,
  X,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PetAction, taskTitle } from "@/lib/pet";
import {
  Appearance,
  COLOURS,
  DEFAULT_APPEARANCE,
  readAppearance,
} from "@/lib/appearance";
import { AppearancePicker } from "./appearance-picker";
import { ProductivityPanel } from "./productivity-panel";
import { TinyPlanner, errorMessage } from "./planner";
import { REACTIONS, type ReactionEvent } from "@/lib/reactions";
import { localDay } from "@/lib/planning";

const PetScene = dynamic(() => import("./pet-scene"), {
  ssr: false,
  loading: () => (
    <div className="scene-loading">
      <span className="loading-apple">✦</span>
      <p>Waking up your little friend…</p>
    </div>
  ),
});
const convex = process.env.NEXT_PUBLIC_CONVEX_URL
  ? new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL)
  : null;
type Task = {
  _id: string;
  title: string;
  completed: boolean;
  goalTitle?: string;
  estimatedMinutes?: number;
  difficulty?: string;
  suggestedDate?: string;
  potentialXP?: number;
  blocked?: boolean;
};
type TaskStore = {
  tasks: Task[] | undefined;
  add: (title: string) => Promise<unknown>;
  toggle: (
    id: string,
    completed: boolean,
  ) => Promise<ReactionEvent[] | undefined>;
  remove: (id: string) => Promise<unknown>;
  cloud: boolean;
};

function useWorkspace() {
  const [owner, setOwner] = useState<string>();
  useEffect(() => {
    try {
      const saved = localStorage.getItem("slay-workspace");
      const id =
        saved && /^[a-f0-9-]{36}$/.test(saved) ? saved : crypto.randomUUID();
      localStorage.setItem("slay-workspace", id);
      setOwner(id);
    } catch {
      setOwner(crypto.randomUUID());
    }
  }, []);
  return owner;
}

function CloudApp() {
  const owner = useWorkspace();
  const tasks = useQuery(api.tasks.list, owner ? { owner } : "skip");
  const add = useMutation(api.tasks.add);
  const toggle = useMutation(api.tasks.setCompleted);
  const remove = useMutation(api.tasks.remove);
  return (
    <Experience
      owner={owner}
      store={{
        tasks,
        cloud: true,
        add: (title) => add({ owner: owner!, title }),
        toggle: (id, completed) =>
          toggle({ owner: owner!, id: id as Id<"tasks">, completed }),
        remove: (id) => remove({ owner: owner!, id: id as Id<"tasks"> }),
      }}
    />
  );
}

function LocalApp() {
  const [tasks, setTasks] = useState<Task[]>();
  useEffect(() => {
    try {
      setTasks(JSON.parse(localStorage.getItem("slay-tasks") || "[]"));
    } catch {
      setTasks([]);
    }
  }, []);
  const save = (next: Task[]) => {
    localStorage.setItem("slay-tasks", JSON.stringify(next));
    setTasks(next);
  };
  return (
    <Experience
      store={{
        tasks,
        cloud: false,
        add: async (title) =>
          save([
            {
              _id: crypto.randomUUID(),
              title: taskTitle(title),
              completed: false,
            },
            ...(tasks || []),
          ]),
        toggle: async (id, completed) => {
          save(
            (tasks || []).map((t) => (t._id === id ? { ...t, completed } : t)),
          );
          return undefined;
        },
        remove: async (id) => save((tasks || []).filter((t) => t._id !== id)),
      }}
    />
  );
}

export function SlayApp() {
  return convex ? (
    <ConvexProvider client={convex}>
      <CloudApp />
    </ConvexProvider>
  ) : (
    <LocalApp />
  );
}

function Experience({ store, owner }: { store: TaskStore; owner?: string }) {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [dateFilter, setDateFilter] = useState<"today" | "upcoming" | "all">(
    "today",
  );
  const [tinyMode, setTinyMode] = useState(false);
  const [tinyTask, setTinyTask] = useState<Task>();
  const [reaction, setReaction] = useState<{
    event: ReactionEvent;
    xp: number;
  }>();
  const seenEvents = useRef(new Set<string>());
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(
    () => () => {
      clearTimeout(reactionTimer.current);
    },
    [],
  );
  const [action, setAction] = useState<PetAction>("idle");
  const [actionId, setActionId] = useState(0);
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState<string[]>([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [appearanceReady, setAppearanceReady] = useState(false);
  const colour = COLOURS.find((c) => c.id === appearance.colour)!;
  useEffect(() => {
    try {
      setAppearance(readAppearance(localStorage.getItem("slay-appearance")));
    } catch {}
    setAppearanceReady(true);
  }, []);
  useEffect(() => {
    if (appearanceReady) {
      try {
        localStorage.setItem("slay-appearance", JSON.stringify(appearance));
      } catch {}
    }
  }, [appearance, appearanceReady]);
  const tasks = store.tasks || [];
  const done = tasks.filter((t) => t.completed).length;
  const visible = tasks
    .filter(
      (t) =>
        (filter === "all" ||
          (filter === "done" ? t.completed : !t.completed)) &&
        (dateFilter === "all" ||
          (dateFilter === "upcoming"
            ? !!t.suggestedDate && t.suggestedDate > today
            : !t.suggestedDate || t.suggestedDate <= today)),
    )
    .sort((a, b) =>
      tinyMode
        ? Number(a.completed) -
          Number(b.completed) +
          (a.completed === b.completed
            ? (a.estimatedMinutes ?? 30) - (b.estimatedMinutes ?? 30)
            : 0)
        : (a.suggestedDate ?? today).localeCompare(b.suggestedDate ?? today),
    );
  function onEvents(events: ReactionEvent[]) {
    const fresh = events.filter((e) => !seenEvents.current.has(e.id));
    if (!fresh.length) return;
    fresh.forEach((e) => seenEvents.current.add(e.id));
    const event = [...fresh].sort(
      (a, b) => REACTIONS[b.type].priority - REACTIONS[a.type].priority,
    )[0];
    setAction(REACTIONS[event.type].action);
    setActionId((n) => n + 1);
    setReaction({ event, xp: fresh.reduce((sum, e) => sum + e.xp, 0) });
    if (event.type === "LOW_MOTIVATION") setTinyMode(true);
    clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(
      () => setReaction(undefined),
      REACTIONS[event.type].duration,
    );
  }
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const update = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  function react(next: PetAction) {
    setAction(next);
    setActionId((n) => n + 1);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError("");
    try {
      const value = taskTitle(title);
      setPending(true);
      await store.add(value);
      setTitle("");
    } catch {
      setError("Couldn’t save that task. Use 1–200 characters and try again.");
    } finally {
      setPending(false);
    }
  }
  async function changeTask(task: Task, remove = false) {
    setBusy((ids) => [...ids, task._id]);
    setError("");
    try {
      if (remove) await store.remove(task._id);
      else {
        const events = await store.toggle(task._id, !task.completed);
        if (events) onEvents(events);
        else if (!task.completed) react("celebrate");
      }
    } catch {
      setError("That change didn’t save. Please try again.");
    } finally {
      setBusy((ids) => ids.filter((id) => id !== task._id));
    }
  }
  return (
    <div
      className="app-shell"
      style={
        {
          "--space-colour": colour.value,
          "--space-edge": colour.edge,
        } as CSSProperties
      }
    >
      <div className="space-background" aria-hidden="true">
        <svg
          className="pixel-floor"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
        >
          <path d="M0 32H16V16H32V32H64V40H96V24H112V8H144V24H176V40H208V24H224V32H240V16H256V8H288V24H304V40H336V32H352V16H384V32H416V24H432V40H464V32H480V8H512V24H544V40H576V24H592V16H624V32H656V24H672V40H704V16H736V32H768V24H784V8H816V24H848V40H880V32H896V16H928V32H960V24H976V40H1008V32H1024V8H1056V24H1088V40H1120V24H1136V16H1168V32H1200V24H1216V40H1248V16H1280V32H1312V24H1328V8H1360V24H1392V40H1424V24H1440V48H0Z" />
        </svg>
      </div>
      <main>
        <section className="pet-column" aria-label="Your virtual pet">
          <div className="pet-stage">
            <div className="pet-canvas">
              <PetScene
                action={action}
                actionId={actionId}
                onAction={react}
                reducedMotion={reducedMotion}
                variant={appearance.pet}
              />
            </div>
          </div>
          <div className="pet-footer">
            <div className="pet-controls" aria-label="Pet controls">
              <button
                onClick={() => react("feed")}
                aria-label="Feed Miso"
                title="Feed"
              >
                <Cookie size={18} />
              </button>
              <button
                onClick={() => react("play")}
                aria-label="Play with Miso"
                title="Play"
              >
                <Sparkles size={18} />
              </button>
              <button
                onClick={() => react("sleep")}
                aria-label="Let Miso nap"
                title="Nap"
              >
                <Moon size={18} />
              </button>
            </div>
          </div>
        </section>
        <section className="tasks-column" aria-labelledby="tasks-heading">
          <div className="task-panel">
            <div className="list-heading">
              <h1 id="tasks-heading">Your little to-dos</h1>
              <span>
                {done}/{tasks.length} done <CheckCheck size={15} />
              </span>
            </div>
            <form onSubmit={submit} className="task-form">
              <label htmlFor="task" className="sr-only">
                Add a task
              </label>
              <input
                id="task"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Add a little task…"
                maxLength={200}
                disabled={!store.tasks || pending}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={!title.trim() || pending || !store.tasks}
                aria-label="Add task"
              >
                <Plus size={22} />
              </button>
            </form>
            <div className="list-toolbar">
              <div className="filters" aria-label="Filter tasks">
                {(["all", "active", "done"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    aria-pressed={filter === f}
                    className={filter === f ? "selected" : ""}
                  >
                    {f === "all" ? "All" : f === "active" ? "To do" : "Done"}
                  </button>
                ))}
              </div>
              <label className="date-filter">
                <span className="sr-only">Task dates</span>
                <select
                  aria-label="Task dates"
                  value={dateFilter}
                  onChange={(e) =>
                    setDateFilter(e.target.value as typeof dateFilter)
                  }
                >
                  <option value="today">Today & overdue</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="all">All dates</option>
                </select>
              </label>
            </div>
            {tinyMode && (
              <p className="tiny-mode-note">
                One little thing at a time. Your smallest steps come first.
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="task-list" aria-busy={!store.tasks}>
              {!store.tasks ? (
                <p className="empty-title">Gathering your little tasks…</p>
              ) : visible.length ? (
                <ul>
                  {visible.map((task) => (
                    <li
                      key={task._id}
                      className={task.completed ? "completed" : ""}
                    >
                      <button
                        className="check-button"
                        onClick={() => changeTask(task)}
                        aria-label={`${task.completed ? "Mark incomplete" : "Complete"}: ${task.title}`}
                        disabled={busy.includes(task._id)}
                        aria-pressed={task.completed}
                      >
                        {task.completed && <Check size={14} strokeWidth={3} />}
                      </button>
                      <div className="task-copy">
                        <span className="task-title">{task.title}</span>
                        {(task.goalTitle || task.estimatedMinutes) && (
                          <small className="task-meta">
                            {[
                              task.goalTitle,
                              task.estimatedMinutes
                                ? `${task.estimatedMinutes} min`
                                : null,
                              task.difficulty,
                              task.suggestedDate,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        )}
                        {store.cloud && (
                          <small className="task-reward">
                            {task.potentialXP
                              ? `+${task.potentialXP} XP for Miso`
                              : "Reward already earned"}
                            {task.blocked ? " · Finish dependencies first" : ""}
                          </small>
                        )}
                        {owner && !task.completed && (
                          <button
                            className="make-smaller"
                            onClick={() => setTinyTask(task)}
                            aria-label={`Break into smaller steps: ${task.title}`}
                          >
                            <Scissors size={12} />
                            Make smaller
                          </button>
                        )}
                      </div>
                      <button
                        className="delete-button"
                        onClick={() => changeTask(task, true)}
                        aria-label={`Delete: ${task.title}`}
                        disabled={busy.includes(task._id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">
                  <span className="empty-cat" aria-hidden="true">
                    ฅ^•ﻌ•^ฅ
                  </span>
                  <p className="empty-title">
                    {filter === "done"
                      ? "Your wins will live here."
                      : filter === "active" && tasks.length
                        ? "All done. Time for a little break."
                        : "A fresh little start."}
                  </p>
                  <p>
                    {filter === "done"
                      ? "Check off a task to make Miso purr."
                      : "Add something small. You’ve got this."}
                  </p>
                </div>
              )}
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Tasks completed"
              aria-valuemin={0}
              aria-valuemax={tasks.length || 1}
              aria-valuenow={done}
            >
              <span
                style={{
                  width: `${tasks.length ? (done / tasks.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
          {owner && (
            <ProductivityPanel
              owner={owner}
              today={today}
              onEvents={onEvents}
              tinyMode={tinyMode}
              onTinyMode={() => setTinyMode(!tinyMode)}
              onRest={() => react("sleep")}
            />
          )}
        </section>
      </main>
      {reaction && (
        <div
          className={`pet-reaction ${reaction.event.type.toLowerCase()}`}
          role="status"
          aria-live="polite"
        >
          <span>{reaction.event.message}</span>
          {reaction.xp > 0 && <strong>+{reaction.xp} XP</strong>}
          <button
            aria-label="Dismiss pet message"
            onClick={() => setReaction(undefined)}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {owner && tinyTask && (
        <TinyPlanner
          owner={owner}
          task={tinyTask}
          onClose={() => setTinyTask(undefined)}
          onEvents={onEvents}
        />
      )}
      <AppearancePicker appearance={appearance} onChange={setAppearance} />
    </div>
  );
}
