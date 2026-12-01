"use client";

import dynamic from "next/dynamic";
import {
  ConvexProvider,
  ConvexReactClient,
  useMutation,
  useQuery,
} from "convex/react";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Apple,
  Check,
  CheckCheck,
  Cookie,
  Heart,
  Moon,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PetAction, taskTitle } from "@/lib/pet";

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
type Task = { _id: string; title: string; completed: boolean };
type TaskStore = {
  tasks: Task[] | undefined;
  add: (title: string) => Promise<unknown>;
  toggle: (id: string) => Promise<unknown>;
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
  const toggle = useMutation(api.tasks.toggle);
  const remove = useMutation(api.tasks.remove);
  return (
    <Experience
      store={{
        tasks,
        cloud: true,
        add: (title) => add({ owner: owner!, title }),
        toggle: (id) => toggle({ owner: owner!, id: id as Id<"tasks"> }),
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
        toggle: async (id) =>
          save(
            (tasks || []).map((t) =>
              t._id === id ? { ...t, completed: !t.completed } : t,
            ),
          ),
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

function Experience({ store }: { store: TaskStore }) {
  const [action, setAction] = useState<PetAction>("idle");
  const [actionId, setActionId] = useState(0);
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState<string[]>([]);
  const [sound, setSound] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [message, setMessage] = useState("A little focus. A little company.");
  const [about, setAbout] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const aboutDialog = useRef<HTMLDialogElement>(null);
  const tasks = store.tasks || [];
  const done = tasks.filter((t) => t.completed).length;
  const visible = tasks.filter(
    (t) => filter === "all" || (filter === "done" ? t.completed : !t.completed),
  );
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const update = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    if (about) aboutDialog.current?.showModal();
  }, [about]);
  function react(next: PetAction) {
    setAction(next);
    setActionId((n) => n + 1);
    setMessage(
      {
        idle: "A little focus. A little company.",
        feed: "A snack for Miso. A fresh start for you.",
        play: "Tiny paws. Big main-character energy.",
        sleep: "Rest is productive, too. Zzz…",
        celebrate: "One less to-do. One very happy cat.",
      }[next],
    );
    if (sound) {
      try {
        audio.current ??= new AudioContext();
        const ctx = audio.current;
        void ctx.resume();
        [523.25, 659.25, 783.99].forEach((frequency, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = frequency;
          const start = ctx.currentTime + i * 0.09;
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(0.035, start + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.17);
          osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
          };
        });
      } catch {
        setSound(false);
      }
    }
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
        await store.toggle(task._id);
        if (!task.completed) react("celebrate");
      }
    } catch {
      setError("That change didn’t save. Please try again.");
    } finally {
      setBusy((ids) => ids.filter((id) => id !== task._id));
    }
  }
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Slay Hacks home">
          <span className="brand-icon">
            <Apple size={21} strokeWidth={2.2} />
          </span>
          SLAY HACKS
        </a>
        <div className="header-right">
          <span className="header-note">a softer kind of productive</span>
          <button
            className="icon-button"
            onClick={() => setSound(!sound)}
            aria-label={sound ? "Mute pet sounds" : "Enable pet sounds"}
            aria-pressed={sound}
          >
            {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
        </div>
      </header>
      <main>
        <section className="pet-column" aria-label="Your virtual pet">
          <div className="pet-topline">
            <span className="eyebrow">YOUR POCKET-SIZED CHEERLEADER</span>
            <span className="edition">NO. 001 / APPLE</span>
          </div>
          <div className="pet-stage">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span className="floating-star star-one" aria-hidden="true">
              ✳
            </span>
            <span className="floating-star star-two" aria-hidden="true">
              ✧
            </span>
            <div className="pet-canvas">
              <PetScene
                action={action}
                actionId={actionId}
                onAction={react}
                reducedMotion={reducedMotion}
              />
            </div>
            <div className="pet-tag">
              <span className="tag-star">✦</span> meet miso.
              <span className="tag-sub">your tiny hype cat</span>
            </div>
            <div className="drag-note">
              <span aria-hidden="true">〰</span> give me a little swing
            </div>
          </div>
          <div className="pet-footer">
            <span className="pet-mood">
              <Heart size={14} fill="currentColor" />{" "}
              {done ? "feeling loved" : "happy to be here"}
            </span>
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
            <span className="pet-level">LVL {1 + Math.floor(done / 5)}</span>
          </div>
        </section>
        <section className="tasks-column" aria-labelledby="tasks-heading">
          <div className="chapter-label">
            <span className="tiny-flower">✳</span> SMALL STEPS, GOOD DAYS
          </div>
          <h1 id="tasks-heading">
            Little tasks.
            <br />
            Big <span>purrs.</span>
            <svg className="title-spark" viewBox="0 0 42 46" aria-hidden="true">
              <path d="M20 2v12M35 10l-9 9M40 28H28" />
            </svg>
          </h1>
          <p className="intro">
            Life’s a lot. Let’s do one thing at a time.
            <br />
            Every little win makes Miso’s day, too.
          </p>
          <div className="task-panel">
            <div className="list-heading">
              <h2>Your little to-dos</h2>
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
                placeholder="What’s one thing you want to do?"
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
              <span className="task-count">{tasks.length - done} to go</span>
            </div>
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
                      <span>{task.title}</span>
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
            <div className="list-bottom">
              <span>
                <span className="save-dot" />
                {store.cloud ? "Synced with Convex" : "Saved on this device"}
              </span>
              <span>little by little.</span>
            </div>
          </div>
          <div className="miso-message" role="status" aria-live="polite">
            <span className="message-star">✦</span>
            <p>{message}</p>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <span>MAKE SPACE FOR THE LITTLE WINS.</span>
        <button onClick={() => setAbout(true)}>
          Made for your everyday <Heart size={12} />
        </button>
      </footer>
      {about && (
        <dialog
          ref={aboutDialog}
          aria-labelledby="about-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              const r = e.currentTarget.getBoundingClientRect();
              if (
                e.clientX < r.left ||
                e.clientX > r.right ||
                e.clientY < r.top ||
                e.clientY > r.bottom
              )
                setAbout(false);
            }
          }}
          onCancel={() => setAbout(false)}
        >
          <button
            className="modal-close icon-button"
            aria-label="Close about"
            onClick={() => setAbout(false)}
          >
            <X size={20} />
          </button>
          <span className="tiny-flower">✳</span>
          <h2 id="about-title">A little company.</h2>
          <p>
            Miso is your tiny companion for everyday wins. Add a task, check it
            off, and watch your little friend celebrate.
          </p>
          <p>
            Drag the apple to swing it. Use the three buttons to feed, play, or
            nap. Sound is off until you turn it on.
          </p>
          <button
            className="modal-done"
            autoFocus
            onClick={() => setAbout(false)}
          >
            Let’s do a little thing
          </button>
        </dialog>
      )}
    </div>
  );
}
