"use client";
import { CSSProperties, useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { api } from "../../convex/_generated/api";
import {
  MOODS,
  MONTHS,
  WEEKDAYS,
  calendarDate,
  daysInMonth,
  monthCells,
  readableDay,
  shiftMonth,
} from "@/lib/mood";
import { errorMessage } from "./planner";

export function MoodTracker({
  owner,
  today,
}: {
  owner: string;
  today: string;
}) {
  const [cursor, setCursor] = useState(today.slice(0, 7));
  const [view, setView] = useState<"month" | "year">("month");
  const [selectedDay, setSelectedDay] = useState(today);
  const [score, setScore] = useState<number>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const [year, month] = cursor.split("-").map(Number);
  const moods = useQuery(api.moods.year, { owner, year });
  const selectedYear = Number(selectedDay.slice(0, 4));
  const otherYear = useQuery(
    api.moods.year,
    selectedYear === year ? "skip" : { owner, year: selectedYear },
  );
  const selectedRecords = selectedYear === year ? moods : otherYear;
  const recordedScore = selectedRecords?.find(
    (entry) => entry.day === selectedDay,
  )?.mood;
  const save = useMutation(api.moods.save);
  const colours = new Map(
    (moods ?? []).map((entry) => [entry.day, entry.mood]),
  );
  const currentMonth = today.slice(0, 7);
  const logged = (moods ?? []).filter((entry) =>
    entry.day.startsWith(cursor),
  ).length;
  const monthTitle = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${cursor}-01T12:00:00Z`));

  useEffect(() => {
    setScore(recordedScore);
  }, [selectedDay, recordedScore]);
  useEffect(() => {
    setSaved(false);
    setError("");
  }, [selectedDay]);
  // Follow local midnight only when the user was logging the previous today.
  const [previousToday, setPreviousToday] = useState(today);
  useEffect(() => {
    if (today !== previousToday) {
      if (selectedDay === previousToday) setSelectedDay(today);
      if (cursor === previousToday.slice(0, 7)) setCursor(today.slice(0, 7));
      setPreviousToday(today);
    }
  }, [today, previousToday, selectedDay, cursor]);

  function chooseDay(day: string) {
    setSelectedDay(day);
    setCursor(day.slice(0, 7));
  }
  function navigate(delta: number) {
    const next = shiftMonth(cursor, delta * (view === "year" ? 12 : 1));
    setCursor(next > currentMonth ? currentMonth : next);
  }
  function dayButton(day: string, compact = false) {
    const mood = MOODS.find((level) => level.score === colours.get(day));
    const future = day > today;
    return (
      <button
        key={day}
        type="button"
        className={`mood-day ${compact ? "compact" : ""} ${mood ? "logged" : "unlogged"} ${selectedDay === day ? "selected" : ""}`}
        style={{ "--mood-colour": mood?.colour } as CSSProperties}
        aria-label={`${readableDay(day)}: ${mood ? `${mood.label}, ${mood.score} out of 5` : future ? "future day" : "not logged"}`}
        aria-current={day === today ? "date" : undefined}
        aria-pressed={selectedDay === day}
        disabled={future || busy || !moods}
        onClick={() => chooseDay(day)}
        title={`${readableDay(day)} · ${mood?.label ?? (future ? "Future day" : "Not logged")}`}
      >
        {compact ? (
          <span className="sr-only">{day.slice(-2)}</span>
        ) : (
          <span>{Number(day.slice(-2))}</span>
        )}
      </button>
    );
  }

  return (
    <section
      className="productivity-card mood-tracker"
      aria-labelledby="mood-heading"
    >
      <div className="section-heading">
        <h2 id="mood-heading">Your days in colour</h2>
        <span className="field-help">Mood journal</span>
      </div>
      <p className="mood-prompt">How are you feeling?</p>
      <p className="mood-selected-date">
        {selectedDay === today ? "Today · " : "Logging · "}
        {readableDay(selectedDay)}
      </p>
      <div
        className="mood-scale"
        role="group"
        aria-label={`Mood for ${readableDay(selectedDay)}`}
      >
        {MOODS.map((level) => (
          <button
            key={level.score}
            type="button"
            className={`mood-choice ${score === level.score ? "chosen" : ""}`}
            style={{ "--mood-colour": level.colour } as CSSProperties}
            aria-label={`${level.score} out of 5: ${level.label}`}
            aria-pressed={score === level.score}
            disabled={busy || !selectedRecords}
            onClick={() => {
              setScore(level.score);
              setSaved(false);
              setError("");
            }}
          >
            <span className="mood-choice-swatch">{level.score}</span>
            <span>{level.label}</span>
          </button>
        ))}
      </div>
      <div className="mood-save-row">
        <button
          className="small-primary"
          disabled={score === undefined || busy || !selectedRecords}
          onClick={async () => {
            if (score === undefined || busy) return;
            setBusy(true);
            setError("");
            try {
              await save({ owner, day: selectedDay, today, mood: score });
              setSaved(true);
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? (
            "Saving…"
          ) : saved ? (
            <>
              <Check size={14} />
              Mood saved
            </>
          ) : recordedScore !== undefined ? (
            "Update mood"
          ) : (
            "Save mood"
          )}
        </button>
        <span className="field-help" role="status" aria-live="polite">
          {saved ? "A little moment, recorded." : "No right or wrong answer."}
        </span>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="mood-calendar-header">
        <div className="mood-view-tabs" aria-label="Mood calendar view">
          <button
            type="button"
            aria-pressed={view === "month"}
            onClick={() => setView("month")}
            disabled={busy}
          >
            Month
          </button>
          <button
            type="button"
            aria-pressed={view === "year"}
            onClick={() => setView("year")}
            disabled={busy}
          >
            Year
          </button>
        </div>
        <button
          className="text-button mood-today"
          onClick={() => {
            setCursor(currentMonth);
            setSelectedDay(today);
          }}
          disabled={busy}
        >
          Today
        </button>
      </div>
      <div className="mood-month-nav">
        <button
          type="button"
          aria-label={`Previous ${view}`}
          disabled={busy || (year <= 1900 && (view === "year" || month === 1))}
          onClick={() => navigate(-1)}
        >
          <ChevronLeft size={18} />
        </button>
        <h3 aria-live="polite">{view === "year" ? year : monthTitle}</h3>
        <button
          type="button"
          aria-label={`Next ${view}`}
          disabled={
            busy ||
            (view === "year"
              ? year >= Number(today.slice(0, 4))
              : cursor >= currentMonth)
          }
          onClick={() => navigate(1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      {!moods ? (
        <p className="field-help" role="status">
          Gathering your days…
        </p>
      ) : view === "month" ? (
        <div className="mood-month-grid" role="group" aria-label={monthTitle}>
          {WEEKDAYS.map((day) => (
            <span className="mood-weekday" key={day} aria-hidden="true">
              {day}
            </span>
          ))}
          {monthCells(year, month).map((day, index) =>
            day ? (
              dayButton(day)
            ) : (
              <span key={`blank-${index}`} aria-hidden="true" />
            ),
          )}
        </div>
      ) : (
        <div
          className="mood-year-scroll"
          tabIndex={0}
          role="region"
          aria-label={`Mood chart for ${year}, scroll to see all months`}
        >
          <table className="mood-year-table">
            <caption className="sr-only">
              Actual calendar dates in {year}. Empty squares have no entry.
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Day</span>
                </th>
                {MONTHS.map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 31 }, (_, i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  {MONTHS.map((name, m) => (
                    <td key={name}>
                      {i + 1 <= daysInMonth(year, m + 1) ? (
                        dayButton(calendarDate(year, m + 1, i + 1), true)
                      ) : (
                        <span
                          className="mood-invalid"
                          aria-label="No such date"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="field-help mood-calendar-note">
        {view === "month"
          ? `${logged} of ${daysInMonth(year, month)} days logged. `
          : "One square for each real date. "}
        Unlogged days stay blank. Select today or a past day to add or edit a
        mood.
      </p>
    </section>
  );
}
