import { useState } from "react";
import {
  Aperture,
  ArrowRight,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  CircleUserRound,
  House,
  Plus,
  Search,
} from "lucide-react";

type Tab = "today" | "diary" | "trends" | "you";

const tabs = [
  { id: "today", label: "Today", icon: House },
  { id: "diary", label: "Diary", icon: BookOpen },
  { id: "trends", label: "Trends", icon: ChartNoAxesColumnIncreasing },
  { id: "you", label: "You", icon: CircleUserRound },
] as const;

const macroPreview = [
  { id: "protein", label: "Protein", value: 0, target: 145, unit: "g" },
  { id: "carbs", label: "Carbs", value: 0, target: 230, unit: "g" },
  { id: "fat", label: "Fat", value: 0, target: 70, unit: "g" },
];

function Wordmark() {
  return (
    <span className="wordmark">
      <span className="wordmark__seed" aria-hidden="true" />
      membra
    </span>
  );
}

function ShellNav({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="rail-nav" aria-label="Main navigation">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "rail-nav__item is-active" : "rail-nav__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" className="rail-nav__capture">
        <Aperture size={18} strokeWidth={1.8} aria-hidden="true" />
        <span>Add a meal</span>
      </button>
    </nav>
  );
}

function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {tabs.slice(0, 2).map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "tabbar__item is-active" : "tabbar__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" className="tabbar__capture" aria-label="Add a meal">
        <Plus size={25} strokeWidth={2} aria-hidden="true" />
      </button>
      {tabs.slice(2).map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "tabbar__item is-active" : "tabbar__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function MacroRow({
  label,
  value,
  target,
  unit,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
}) {
  const amount = Math.min(100, Math.round((value / target) * 100));
  return (
    <div className="macro">
      <div className="macro__top">
        <span>{label}</span>
        <span className="macro__value">
          {value}
          <span> / {target}{unit}</span>
        </span>
      </div>
      <div className="macro__track" aria-hidden="true">
        <span style={{ width: `${amount}%` }} />
      </div>
    </div>
  );
}

function EnergyCard() {
  return (
    <section className="energy" aria-label="Energy budget">
      <div className="energy__topline">
        <span className="eyebrow">Daily budget</span>
        <span className="energy__target">2,100 kcal</span>
      </div>
      <div className="energy__figures">
        <div>
          <span className="energy__number">0</span>
          <span className="energy__eaten">kcal eaten</span>
        </div>
        <div className="energy__left">
          <span className="energy__left-value">2,100</span>
          <span className="energy__left-label">left today</span>
        </div>
      </div>
      <div className="ruler" aria-hidden="true">
        <span className="ruler__fill" style={{ width: "0%" }} />
        <span className="ruler__ticks" />
      </div>
      <div className="energy__footer">
        <span>0% of target</span>
        <span>Protein first</span>
      </div>
    </section>
  );
}

function EmptyDay({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="empty-day">
      <span className="empty-day__number">01</span>
      <div>
        <h3>Nothing logged yet</h3>
        <p>A photo, a description or a quick search. Start wherever the meal is.</p>
      </div>
      <button type="button" className="button button--ink button--small" onClick={onAdd}>
        Log a meal
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function Today({ onAdd }: { onAdd: () => void }) {
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <div className="page page--today">
      <header className="page-head">
        <div>
          <span className="eyebrow">{today}</span>
          <h1>Today</h1>
        </div>
        <button type="button" className="icon-button" aria-label="Search foods">
          <Search size={20} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>

      <EnergyCard />

      <section className="macros" aria-label="Macronutrients">
        {macroPreview.map((macro) => (
          <MacroRow key={macro.id} {...macro} />
        ))}
      </section>

      <button type="button" className="capture-card" onClick={onAdd}>
        <span className="capture-card__copy">
          <span className="eyebrow">AI meal scan</span>
          <span className="capture-card__title">Photograph the plate.</span>
          <span className="capture-card__body">
            Your model estimates the food. You check every number before it lands.
          </span>
          <span className="capture-card__action">
            Open the camera
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </span>
        <span className="capture-card__lens" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <section className="section">
        <div className="section__head">
          <h2>The day so far</h2>
          <span className="section__note">0 meals</span>
        </div>
        <EmptyDay onAdd={onAdd} />
      </section>

      <section className="section">
        <div className="section__head">
          <h2>Micronutrients</h2>
          <button type="button" className="text-button">
            All eight
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="micro-strip">
          <div className="micro-strip__empty">Your mineral and vitamin coverage will appear here.</div>
        </div>
      </section>
    </div>
  );
}

function Diary() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Wednesday, 13 May</span>
          <h1>Diary</h1>
        </div>
        <button type="button" className="button button--ink button--small">
          Copy day
        </button>
      </header>
      <div className="placeholder-panel">
        <BookOpen size={28} strokeWidth={1.5} aria-hidden="true" />
        <h2>The daily record</h2>
        <p>Meals, portions and the day's totals will live here.</p>
      </div>
    </div>
  );
}

function Trends() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">The longer view</span>
          <h1>Trends</h1>
        </div>
      </header>
      <div className="placeholder-panel">
        <ChartNoAxesColumnIncreasing size={28} strokeWidth={1.5} aria-hidden="true" />
        <h2>Evidence builds slowly</h2>
        <p>Log a few days and this page will show the shape of your week.</p>
      </div>
    </div>
  );
}

function You() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Settings</span>
          <h1>You</h1>
        </div>
      </header>
      <div className="placeholder-panel">
        <CircleUserRound size={28} strokeWidth={1.5} aria-hidden="true" />
        <h2>Your targets, model and data</h2>
        <p>Sensible defaults for now. Everything will stay on this device.</p>
      </div>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>("today");
  const openAdd = () => undefined;

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <Wordmark />
          <p>Food, measured.</p>
        </div>
        <ShellNav tab={tab} onChange={setTab} />
        <div className="rail__foot">
          <span className="rail__status" aria-hidden="true" />
          Local to this device
        </div>
      </aside>

      <div className="app-column">
        <header className="mobile-head">
          <Wordmark />
          <span className="mobile-head__date">
            {new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date())}
          </span>
        </header>

        <main>
          {tab === "today" && <Today onAdd={openAdd} />}
          {tab === "diary" && <Diary />}
          {tab === "trends" && <Trends />}
          {tab === "you" && <You />}
        </main>

        <TabBar tab={tab} onChange={setTab} />
      </div>
    </div>
  );
}
