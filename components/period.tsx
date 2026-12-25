import { plural } from "@/lib/format";
import type { Unit } from "@/lib/months";

type Props = { size: number; setSize: (size: number) => void; unit: Unit };
export const Period = ({ size, setSize, unit }: Props) => (
  <div className="periods" role="group" aria-label="Period">
    {[6, 12].map((n) => (
      <button key={n} aria-pressed={n === size} onClick={() => setSize(n)}>
        {plural(n, unit)}
      </button>
    ))}
  </div>
);
