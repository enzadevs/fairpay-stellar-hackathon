"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSnow } from "@/components/snow";
import { accountUrl, EXAMPLE, FAIRPAY, FINGERPRINT_CHECKER, receiptUrl, REGISTRY } from "@/lib/network";
import { clamp, ease, layoutOf, mix, restAtSteps, STEPS, type View, viewOf, type Way } from "./motion";
import { createScene } from "./scene";

/** The visitor's own payments, after the "Try it" page. A receipt is missing when our server sent the payment. */
export type Mine = { address: string; locked?: string; paid?: string; back?: string; ways: Way[] };

type Side = { title: string; text: string; fresh?: boolean; link?: [text: string, href: string] };
type Step = { people: Side; stellar: Side };

function stepsOf(way: Way, mine?: Mine): Step[] {
  const own = (hash?: string) => (hash ? receiptUrl(hash) : accountUrl(mine?.address ?? FAIRPAY));
  return [
    {
      people: {
        title: "1. A fingerprint makes the account",
        text: "No password, no email.",
      },
      stellar: {
        title: "Smart Account Kit",
        fresh: true,
        text: "An OpenZeppelin contract checks the fingerprint. Protocol 27 ties each signature to this account.",
        link: mine ? ["My account", own()] : ["See it on Stellar", accountUrl(FINGERPRINT_CHECKER)],
      },
    },
    {
      people: {
        title: "2. The fee is paid for them",
        text: "They only see dollars.",
      },
      stellar: {
        title: "OpenZeppelin Relayer",
        text: "Sends the payment and pays the fee.",
        link: mine ? ["My first payment", own(mine.locked)] : ["See a payment", receiptUrl(EXAMPLE.locked)],
      },
    },
    {
      people: { title: "3. The $10 is locked", text: "The app can't take it. Neither can we." },
      stellar: {
        title: "The FairPay contract",
        text: "No owner. Nobody can change its rules.",
        link: ["See it in Stellar Registry", REGISTRY.page],
      },
    },
    way === "app"
      ? {
          people: {
            title: "4. Opened? The app is paid",
            text: "One fingerprint is enough.",
          },
          stellar: {
            title: "Numbered addresses, Protocol 30",
            fresh: true,
            text: "The payment carries the app's number.",
            link: mine ? ["My payment to the app", own(mine.paid)] : ["See a real payment", receiptUrl(EXAMPLE.paid)],
          },
        }
      : {
          people: {
            title: "4. Not opened? It comes back",
            text: "The month ends and the $10 returns.",
          },
          stellar: {
            title: "The clock of Stellar",
            text: "The network decides when the month is over.",
            link: mine ? ["My money coming back", own(mine.back)] : ["See a real return", receiptUrl(EXAMPLE.back)],
          },
        },
    {
      people: {
        title: "5. Anyone can check it",
        text: "Every payment has a public receipt.",
      },
      stellar: {
        title: "The public record",
        text: "FairPay has no database.",
        link: mine ? ["All my receipts", own()] : ["See every payment", accountUrl(FAIRPAY)],
      },
    },
  ];
}

/** Each word is a part of its own, because the words of the next step light up one after another. */
const Title = ({ children }: { children: string }) => (
  <h3>
    {children.split(" ").map((word, i) => (
      <span key={i}>{word} </span>
    ))}
  </h3>
);

/** Five steps of a payment. Scrolling moves a coin through machines that thaw and work when it comes. */
export function Journey({ mine }: { mine?: Mine }) {
  const section = useRef<HTMLElement>(null);
  const [way, setWay] = useState<Way>(mine?.ways[0] ?? "app");
  /** The side that was pressed. The coin rolls back to the fork before `way` follows. */
  const [chosen, setChosen] = useState(way);
  const snow = useSnow();
  const now = useRef({ way, chosen, snow });
  const player = useRef<ReturnType<typeof play>>(undefined);

  useEffect(() => {
    player.current = play(section.current!, now.current, setWay);
    return () => player.current?.stop();
  }, []);
  useLayoutEffect(() => {
    Object.assign(now.current, { way, chosen, snow });
    player.current?.measure();
  }, [way, chosen, snow]);

  const steps = stepsOf(way, mine);
  const jump = (n: number) => ({
    onClick: () => player.current?.show(n),
    onFocus: () => player.current?.show(n),
  });
  return (
    <section className="journey" ref={section} aria-label="Five steps of a payment">
      <div className="stage">
        <canvas aria-hidden="true" />
        <ol className="people">
          {steps.map(({ people }, n) => (
            <li key={n} {...jump(n)}>
              <Title>{people.title}</Title>
              <div className="body">
                <p>{people.text}</p>
                {n === 3 && (mine?.ways.length ?? 2) > 1 && (
                  <div className="ways" role="group" aria-label="What happens this month">
                    <button aria-pressed={chosen === "app"} onClick={() => setChosen("app")}>
                      They open it
                    </button>
                    <button aria-pressed={chosen === "back"} onClick={() => setChosen("back")}>
                      They never do
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
        <ol className="stellar" aria-label="What Stellar does in each step">
          {steps.map(({ stellar }, n) => (
            <li key={n} {...jump(n)}>
              {stellar.fresh && <span className="fresh">New in 2026</span>}
              <Title>{stellar.title}</Title>
              <div className="body">
                <p>{stellar.text}</p>
                {stellar.link && (
                  <a href={stellar.link[1]} target="_blank" rel="noreferrer">
                    {stellar.link[0]}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type Item = {
  li: HTMLElement;
  height: number;
  title: number;
  words: HTMLElement[];
  body: HTMLElement;
  tag: HTMLElement | null;
};
const SMALL_TEXT = 0.46;

/** Moves the words and the drawing. It runs outside React, because it changes them on every frame. */
function play(section: HTMLElement, now: { way: Way; chosen: Way; snow: boolean }, setWay: (way: Way) => void) {
  const stage = section.querySelector<HTMLElement>(".stage")!;
  const scene = createScene(section.querySelector("canvas")!, getComputedStyle(section).fontFamily);
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let view: View;
  let columns: Item[][] = [];
  /** Where the coin is, how fast it moves, and the scroll position that the machines follow. */
  let place = 0;
  let speed = 0;
  let work = 0;
  let last = 0;
  let next = 0;
  let started = false;

  const measure = () => {
    columns = [".people", ".stellar"].map((column) =>
      [...section.querySelectorAll<HTMLElement>(`${column} > li`)].map((li) => {
        const title = li.querySelector("h3")!;
        return {
          li,
          height: li.offsetHeight,
          title: title.offsetTop + title.offsetHeight,
          words: [...title.children] as HTMLElement[],
          body: li.querySelector<HTMLElement>(".body")!,
          tag: li.querySelector<HTMLElement>(".fresh"),
        };
      }),
    );
  };
  const resize = () => {
    view = viewOf(stage.clientWidth, stage.clientHeight);
    scene.resize(view);
    measure();
  };
  /** Pixels to scroll for one step. */
  const stepHeight = () => (section.offsetHeight - view.height) / (STEPS - 1);

  function words(layout: ReturnType<typeof layoutOf>) {
    const { focus, near, rows } = layout;
    columns.forEach((column, right) =>
      column.forEach(({ li, height, title, words, body, tag }, n) => {
        const ahead = n - focus;
        let top: number;
        let size = 1;
        let shown: number;
        if (view.phone) {
          const start = view.picture + 14 + (right ? columns[0][n].height + 14 : 0);
          top = start + clamp(ahead, -1, 1) * 70;
          shown = clamp(1 - Math.abs(ahead) * 2.3);
        } else {
          size = mix(SMALL_TEXT, 1, near[n]);
          top = rows[n] - mix(title * SMALL_TEXT, height, near[n]) / 2;
          shown = mix(0.72, 1, near[n]);
        }
        li.style.transform = `translateY(${top.toFixed(1)}px) scale(${size.toFixed(4)})`;
        li.style.opacity = shown.toFixed(3);
        li.style.pointerEvents = shown < 0.05 ? "none" : "";
        const details = clamp(1 - Math.abs(ahead) * 2.6).toFixed(3);
        body.style.opacity = details;
        if (tag) tag.style.opacity = details;
        li.classList.toggle("on", Math.round(focus) === n);
        words.forEach((word, i) => {
          const lit = ahead > 0 && !view.phone ? ease((1 - ahead) * 2.1 - (i / words.length) * 0.9 - 0.15) : 1;
          word.style.opacity = mix(0.6, 1, lit).toFixed(3);
        });
      }),
    );
  }

  function frame(time: number) {
    next = requestAnimationFrame(frame);
    const dt = Math.min(0.034, (time - last) / 1000);
    last = time;
    const { top } = section.getBoundingClientRect();
    const scrolled = clamp(-top / stepHeight(), 0, STEPS - 1);
    let goal = restAtSteps(scrolled);
    if (now.chosen !== now.way) {
      if (place > 2.32 && !calm) goal = 2.25;
      else {
        now.way = now.chosen;
        setWay(now.way);
      }
    }
    const before = place;
    if (calm || !started) {
      place = calm ? Math.round(goal) : goal;
      work = calm ? place + 0.3 : scrolled;
      started = true;
    } else {
      // a spring that stops without swinging back
      const pull = now.chosen !== now.way || goal - place > 0.6 ? 95 : 150;
      speed += ((goal - place) * pull - speed * 2 * Math.sqrt(pull)) * dt;
      place = clamp(place + speed * dt, 0, STEPS - 1);
      work = mix(work, scrolled, 1 - Math.exp(-dt * 10));
    }
    const layout = layoutOf(place, view);
    words(layout);
    scene.draw({
      layout,
      place,
      scrolled: work,
      arrived: clamp(1 - top / view.height),
      way: now.way,
      time,
      dt,
      rolling: Math.abs(place - before) > 0.05 * dt,
      calm,
      snow: now.snow && !calm,
    });
  }

  const sizes = new ResizeObserver(resize);
  // nothing is drawn while the section is off the screen
  const visible = new IntersectionObserver(
    ([entry]) => {
      cancelAnimationFrame(next);
      if (!entry.isIntersecting) return;
      last = performance.now();
      next = requestAnimationFrame(frame);
    },
    { rootMargin: "200px" },
  );
  resize();
  words(layoutOf(0, view!));
  sizes.observe(stage);
  visible.observe(section);

  return {
    measure,
    /** Scrolls to a step that isn't in focus yet. */
    show(n: number) {
      if (Math.round(layoutOf(place, view).focus) === n) return;
      const { top } = section.getBoundingClientRect();
      scrollBy({ top: top + n * stepHeight(), behavior: calm ? "auto" : "smooth" });
    },
    stop() {
      cancelAnimationFrame(next);
      sizes.disconnect();
      visible.disconnect();
    },
  };
}
