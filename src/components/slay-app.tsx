"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WORKSPACE_PAGES } from "@/lib/navigation";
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
import {
  DEFAULT_PET_NAME,
  normalisePetName,
  PetAction,
  taskTitle,
} from "@/lib/pet";
import { PetNameContext } from "./pet-name-context";
import {
  Appearance,
  COLOURS,
  DEFAULT_APPEARANCE,
  readAppearance,
  getShellColour,
} from "@/lib/appearance";
import { AppearancePicker } from "./appearance-picker";
import { PixelBackground } from "./pixel-background";
import { ProductivityPanel } from "./productivity-panel";
import { TinyPlanner, errorMessage } from "./planner";
import { REACTIONS, type ReactionEvent } from "@/lib/reactions";
import { localDay } from "@/lib/planning";
import { Onboarding } from "./onboarding";
import { hasWaitingTasks } from "@/lib/pet-mood";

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
  _creationTime?: number;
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
  const profile = useQuery(api.pets.profile, owner ? { owner } : "skip");
  const rename = useMutation(api.pets.rename);
  const completeOnboarding = useMutation(api.pets.completeOnboarding);
  const tasks = useQuery(api.tasks.list, owner ? { owner } : "skip");
  const add = useMutation(api.tasks.add);
  const toggle = useMutation(api.tasks.setCompleted);
  const remove = useMutation(api.tasks.remove);
  if (!owner || !profile)
    return (
      <div className="onboarding-loading" role="status">
        Waking up your companion…
      </div>
    );
  if (!profile.onboarded)
    return (
      <Onboarding
        petName={profile.name}
        onFinish={async (name) => {
          await completeOnboarding({ owner, name });
        }}
      />
    );
  return (
    <Experience
      owner={owner}
      petName={profile?.name ?? DEFAULT_PET_NAME}
      lastTaskCompletedAt={profile.lastTaskCompletedAt}
      onRename={async (name) => {
        if (!owner)
          throw new Error("Your pet is still loading. Please try again.");
        const saved = await rename({ owner, name });
        try {
          localStorage.setItem("slay-pet-name", saved);
        } catch {}
      }}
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
  const [petName, setPetName] = useState(DEFAULT_PET_NAME);
  const [onboarded, setOnboarded] = useState<boolean>();
  const [lastTaskCompletedAt, setLastTaskCompletedAt] = useState<number>();
  useEffect(() => {
    try {
      setOnboarded(localStorage.getItem("slay-onboarded") === "true");
      const last = Number(localStorage.getItem("slay-last-task"));
      if (last > 0) setLastTaskCompletedAt(last);
      setPetName(
        normalisePetName(
          localStorage.getItem("slay-pet-name") ?? DEFAULT_PET_NAME,
        ),
      );
    } catch {
      setOnboarded(false);
    }
  }, []);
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
  if (onboarded === undefined)
    return (
      <div className="onboarding-loading" role="status">
        Waking up your companion…
      </div>
    );
  if (!onboarded)
    return (
      <Onboarding
        petName={petName}
        onFinish={async (name) => {
          const saved = normalisePetName(name);
          localStorage.setItem("slay-pet-name", saved);
          localStorage.setItem("slay-onboarded", "true");
          setPetName(saved);
          setOnboarded(true);
        }}
      />
    );
  return (
    <Experience
      petName={petName}
      lastTaskCompletedAt={lastTaskCompletedAt}
      onRename={async (name) => {
        const saved = normalisePetName(name);
        localStorage.setItem("slay-pet-name", saved);
        setPetName(saved);
      }}
      store={{
        tasks,
        cloud: false,
        add: async (title) =>
          save([
            {
              _id: crypto.randomUUID(),
              title: taskTitle(title),
              completed: false,
              _creationTime: Date.now(),
            },
            ...(tasks || []),
          ]),
        toggle: async (id, completed) => {
          if (completed) {
            const now = Date.now();
            localStorage.setItem("slay-last-task", String(now));
            setLastTaskCompletedAt(now);
          }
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

function Experience({
  store,
  owner,
  petName,
  onRename,
  lastTaskCompletedAt,
}: {
  store: TaskStore;
  owner?: string;
  petName: string;
  onRename: (name: string) => Promise<void>;
  lastTaskCompletedAt?: number;
}) {
  const pathname = usePathname();
  const page = WORKSPACE_PAGES.find((p) => p.href === pathname)?.id ?? "tasks";
  const [today, setToday] = useState(localDay);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => {
      setToday(localDay());
      setNow(Date.now());
    }, 30000);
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
    <PetNameContext.Provider value={petName}>
      <div
        className="app-shell"
        style={
          {
            "--space-colour": colour.value,
            "--space-edge": colour.edge,
          } as CSSProperties
        }
      >
        <PixelBackground kind={appearance.background} />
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
                  shellColour={getShellColour(appearance)}
                  petName={petName}
                  character={appearance.character}
                  sad={hasWaitingTasks(tasks, now, lastTaskCompletedAt)}
                />
              </div>
            </div>
            <div className="pet-footer">
              <div className="pet-controls" aria-label="Pet controls">
                <button
                  onClick={() => react("feed")}
                  aria-label={`Feed ${petName}`}
                  title="Feed"
                >
                  <Cookie size={18} />
                </button>
                <button
                  onClick={() => react("play")}
                  aria-label={`Play with ${petName}`}
                  title="Play"
                >
                  <Sparkles size={18} />
                </button>
                <button
                  onClick={() => react("sleep")}
                  aria-label={`Let ${petName} nap`}
                  title="Nap"
                >
                  <Moon size={18} />
                </button>
              </div>
            </div>
          </section>
          <section className="tasks-column" aria-label="Productivity workspace">
            <nav className="workspace-nav" aria-label="Workspace pages">
              {WORKSPACE_PAGES.filter((p) => owner || p.id === "tasks").map(
                (p) => (
                  <Link
                    key={p.id}
                    href={p.href}
                    scroll={false}
                    aria-current={page === p.id ? "page" : undefined}
                  >
                    {p.label}
                  </Link>
                ),
              )}
            </nav>
            <div className="workspace-content">
              <div className="task-panel" hidden={page !== "tasks"}>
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
                        {f === "all"
                          ? "All"
                          : f === "active"
                            ? "To do"
                            : "Done"}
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
                            {task.completed && (
                              <Check size={14} strokeWidth={3} />
                            )}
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
                                  ? `+${task.potentialXP} XP for ${petName}`
                                  : "Reward already earned"}
                                {task.blocked
                                  ? " · Finish dependencies first"
                                  : ""}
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
                          ? `Check off a task to make ${petName} purr.`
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
                  view={page}
                  owner={owner}
                  today={today}
                  onEvents={onEvents}
                  tinyMode={tinyMode}
                  onTinyMode={() => setTinyMode(!tinyMode)}
                  onRest={() => react("sleep")}
                />
              )}
            </div>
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
        <AppearancePicker
          appearance={appearance}
          onChange={setAppearance}
          onRename={onRename}
        />
      </div>
    </PetNameContext.Provider>
  );
}
