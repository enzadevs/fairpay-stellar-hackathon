"use client";
import { useState } from "react";

const round = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

export function Calculator() {
  const [people, setPeople] = useState(100);
  const [price, setPrice] = useState(10);
  return (
    <div className="calculator">
      <div>
        <label>
          <span>
            <span>People who open your app</span>
            <output>{people}</output>
          </span>
          <input
            type="range"
            min={10}
            max={1000}
            step={10}
            value={people}
            onChange={(e) => setPeople(Number(e.target.value))}
          />
        </label>
        <label>
          <span>
            <span>Price per month</span>
            <output>${price}</output>
          </span>
          <input type="range" min={2} max={50} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
        </label>
      </div>
      <div aria-live="polite">
        <p className="ans">You get {round(people * price)}.</p>
        <p className="mt-4">
          By card: {round(people * (price * 0.971 - 0.3))} from the same people, after a usual fee of 2.9% plus $0.30.
        </p>
        <p className="mt-4">A card also charges people who never open your app. FairPay doesn&apos;t.</p>
      </div>
    </div>
  );
}
