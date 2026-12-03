// The altitude profile of the 14 stops, in three forms:
//  • wide    hero on laptops: every station named
//  • compact hero on phones: taller box, five stations named, big tap targets
//  • strip   top of a place page: short and wide, this station marked, the track up to it in yellow
// `journey` (with wide or compact) colours the stations already explored green.
import Link from "next/link";
import { STATIONS } from "@/data/places";
import { formatMetres } from "@/lib/text";
import { placeHref } from "@/lib/routes";

const LINE_KM = 87.5;
const TOP_ALTITUDE = 2300;

export type RouteMode = "wide" | "compact" | "strip";

interface RouteProfileProps {
  mode?: RouteMode;
  /** The station being shown (strip). */
  here?: string | null;
  visited?: Record<string, number>;
  journey?: boolean;
  /** Phone version of the strip, so its label stays readable when the drawing shrinks. */
  narrow?: boolean;
  className?: string;
}

/** Batasia Loop has no published altitude: halfway between its neighbours. */
const altitudeOf = (index: number) =>
  STATIONS[index].alt ?? ((STATIONS[index - 1].alt ?? 0) + (STATIONS[index + 1].alt ?? 0)) / 2;

/** Which stations the compact map names, and where the label sits: [anchor, dx, dy]. */
const COMPACT_LABELS: Record<string, ["start" | "end", number, number]> = {
  njp: ["start", 0, -1],
  tindharia: ["end", -1, -1],
  kurseong: ["end", -1, -1],
  ghum: ["end", -1, -1],
  darjeeling: ["end", 0, 1],
};

function Scenery({ id, width, height }: { id: string; width: number; height: number }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky1)" />
          <stop offset="1" stopColor="var(--sky2)" />
        </linearGradient>
      </defs>
      <rect width={width} height={height} fill={`url(#${id})`} />
      <g transform={`scale(${width / 1000} ${height / 330})`}>
        <path d="M560 170 L700 40 L742 78 L790 22 L860 96 L930 60 L1000 120 L1000 330 L560 330Z" fill="var(--far)" />
        <path d="M700 40 L742 78 L722 74 L708 58 Z M790 22 L828 62 L806 56 L792 40Z" fill="var(--snow)" />
        <path d="M0 300 L120 290 L260 240 L420 170 L560 120 L700 92 L820 70 L1000 90 L1000 330 L0 330Z" fill="var(--mid)" />
        <path d="M0 318 L200 305 L380 260 L560 210 L760 180 L1000 200 L1000 330 L0 330Z" fill="var(--near)" />
      </g>
    </>
  );
}

function Train({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(-12 16 12)`} aria-hidden>
      <g className="train">
        <rect x="0" y="6" width="30" height="13" rx="3" fill="var(--loco)" />
        <rect x="4" y="0" width="11" height="9" rx="2" fill="var(--loco)" />
        <rect x="22" y="1" width="4" height="7" fill="var(--loco)" />
        <circle cx="7" cy="21" r="3" fill="var(--color-track)" />
        <circle cx="22" cy="21" r="3" fill="var(--color-track)" />
      </g>
    </g>
  );
}

export function RouteProfile({ mode = "wide", here = null, visited = {}, journey = false, narrow = false, className }: RouteProfileProps) {
  const compact = mode === "compact";
  const strip = mode === "strip";
  const width = strip && narrow ? 640 : 1000;
  const height = compact ? 700 : strip ? (narrow ? 230 : 170) : 330;
  const pad = compact
    ? { l: 60, r: 60, t: 230, b: 70 }
    : strip
      ? { l: 30, r: 30, t: narrow ? 76 : 48, b: 30 }
      : { l: 40, r: 110, t: 80, b: 40 };
  const x = (km: number) => pad.l + (km / LINE_KM) * (width - pad.l - pad.r);
  const y = (altitude: number) => height - pad.b - (altitude / TOP_ALTITUDE) * (height - pad.t - pad.b);

  const points = STATIONS.map((station, index) => {
    const altitude = altitudeOf(index);
    return { ...station, X: x(station.km ?? 0), Y: y(altitude), A: altitude };
  });
  const toPolyline = (list: typeof points) => list.map((p) => `${p.X.toFixed(1)},${p.Y.toFixed(1)}`).join(" ");
  const line = toPolyline(points);
  const hereIndex = here ? points.findIndex((p) => p.id === here) : -1;
  const travelled = hereIndex >= 0 ? toPolyline(points.slice(0, hereIndex + 1)) : "";
  const fontSize = compact ? 34 : strip ? (narrow ? 28 : 17) : 15; // about 12–13 px on screen
  const trackWidth = compact ? 9 : strip ? 6 : 5;
  const seenCount = STATIONS.filter((station) => visited[station.id]).length;

  const label = (p: (typeof points)[number], index: number) => {
    if (mode === "wide") {
      return (
        <text className="lbl" x={p.X + 4} y={p.Y - 14} transform={`rotate(-38 ${p.X + 4} ${p.Y - 14})`} style={{ fontSize }}>
          {p.name}
        </text>
      );
    }
    if (strip) {
      if (index !== hereIndex) return null;
      const anchor = p.X > width * 0.7 ? "end" : p.X < width * 0.3 ? "start" : "middle";
      return (
        <text className="lbl here" x={p.X} y={p.Y - (narrow ? 30 : 20)} textAnchor={anchor} style={{ fontSize }}>
          {p.name}, {formatMetres(p.A)} m
        </text>
      );
    }
    const placement = COMPACT_LABELS[p.id];
    if (!placement) return null;
    // name and height on two lines; above the dot for most, below it for Darjeeling (it sits under Ghum)
    const [anchor, dx, dy] = placement;
    const tx = p.X + dx * 16;
    const ty = dy < 0 ? p.Y - 40 - fontSize * 1.1 : p.Y + 70;
    return (
      <text className="lbl" x={tx} y={ty} textAnchor={anchor} style={{ fontSize }}>
        {p.name}
        <tspan className="alt" x={tx} dy={fontSize * 1.1} style={{ fontSize: fontSize * 0.82 }}>
          {formatMetres(p.A)} m
        </tspan>
      </text>
    );
  };

  const stop = (p: (typeof points)[number], index: number) => {
    const isHere = index === hereIndex;
    const seen = journey && !!visited[p.id];
    const radius = compact ? 13 : strip ? (isHere ? (narrow ? 13 : 10) : narrow ? 7 : 5) : p.id === "ghum" ? 9 : 6.5;
    const fill = journey
      ? seen
        ? "var(--tea)"
        : "var(--snow)"
      : strip && hereIndex >= 0 && index > hereIndex
        ? "var(--snow)"
        : "var(--color-sign)";
    const altitudeText = p.alt ? `, ${formatMetres(p.alt)} metres` : "";
    return (
      <Link
        key={p.id}
        href={placeHref(p.id)}
        className={`stop${isHere ? " here" : ""}${seen ? " seen" : ""}`}
        aria-label={`${p.name}${altitudeText}${seen ? ", explored" : ""}`}
      >
        <title>{`${p.name}${p.alt ? `, ${formatMetres(p.alt)} m` : ""}`}</title>
        <circle cx={p.X} cy={p.Y} r={compact ? 30 : strip ? 22 : 14} fill="transparent" />
        {isHere && <circle cx={p.X} cy={p.Y} r={radius + 8} fill="var(--color-sign)" opacity={0.35} />}
        <circle className="dot" cx={p.X} cy={p.Y} r={radius} fill={fill} stroke="var(--color-track)" strokeWidth={compact ? 5 : 3} />
        {label(p, index)}
      </Link>
    );
  };

  // The train: just below Ghum on the wide map; lower down (Kurseong–Tung) on the phone map, clear of Ghum's label.
  const [trainA, trainB] = compact ? [8, 9] : [10, 11];
  const trainScale = compact ? 1.8 : 1;
  const trainX = (points[trainA].X + points[trainB].X) / 2 - 16 * trainScale;
  const trainY = (points[trainA].Y + points[trainB].Y) / 2 - 26 * trainScale;

  const ariaLabel = strip
    ? `Where ${points[hereIndex]?.name ?? "this place"} sits on the climb from New Jalpaiguri, 146 m, to Ghum, 2,258 m`
    : "Altitude profile of the toy train route from New Jalpaiguri at 146 metres to Ghum at 2,258 metres";

  return (
    <svg className={`profile ${mode}${narrow ? " narrow" : ""} ${className ?? ""}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      <Scenery id={`sky-${mode}${narrow ? "-n" : ""}${journey ? "-j" : ""}`} width={width} height={height} />
      <polyline points={line} fill="none" stroke="var(--color-track)" strokeWidth={trackWidth} strokeLinejoin="round" strokeLinecap="round" />
      {travelled ? (
        <polyline points={travelled} fill="none" stroke="var(--color-sign)" strokeWidth={trackWidth - 2} strokeLinejoin="round" strokeLinecap="round" />
      ) : (
        <polyline points={line} fill="none" stroke="var(--color-sign)" strokeWidth={compact ? 2.5 : 1.5} strokeDasharray={compact ? "4 12" : "2 6"} />
      )}
      {points.map(stop)}
      {!strip && <Train x={trainX} y={trainY} scale={trainScale} />}
      {!strip && <Titles compact={compact} journey={journey} seenCount={seenCount} left={pad.l} />}
      {mode === "wide" && (
        <text x="54" y="318" className="ann">
          New Jalpaiguri, 146 m
        </text>
      )}
      {strip && (
        <>
          <text x={points[0].X} y={height - 8} className="ann end" style={{ fontSize: fontSize * 0.8 }}>
            New Jalpaiguri, 146 m
          </text>
          {hereIndex < 9 && (
            <text x={width - 12} y={points[11].Y - (narrow ? 30 : 20)} textAnchor="end" className="ann end" style={{ fontSize: fontSize * 0.8 }}>
              Ghum, 2,258 m
            </text>
          )}
        </>
      )}
    </svg>
  );
}

function Titles({ compact, journey, seenCount, left }: { compact: boolean; journey: boolean; seenCount: number; left: number }) {
  const lines = journey
    ? [`${seenCount} of ${STATIONS.length} stations${compact ? "" : " explored"}`, ...(compact ? ["explored. Green stops are the ones", "you've visited. Tap any stop."] : ["Green stops are the ones you've visited. Tap any stop to go there."])]
    : compact
      ? ["Climbing 2,100 m", "in 87 km, to India's highest station.", "Tap any station."]
      : ["Climbing 2,100 m in 87 km", "Ghum, 2,258 m: India's highest railway station. Tap any station."];

  if (!compact) {
    return (
      <>
        <text x="30" y="40" className="ann big">
          {lines[0]}
        </text>
        <text x="30" y="62" className="ann">
          {lines[1]}
        </text>
      </>
    );
  }
  return (
    <>
      <text x={left} y="86" className="ann big" style={{ fontSize: 52 }}>
        {lines[0]}
      </text>
      <text x={left} y="134" className="ann" style={{ fontSize: 32 }}>
        {lines[1]}
      </text>
      <text x={left} y="174" className="ann" style={{ fontSize: 32 }}>
        {lines[2]}
      </text>
    </>
  );
}

/** The route for a hero: the wide map on laptops, a taller one with fewer names on phones (no sideways scrolling). */
export function RouteHero(props: Omit<RouteProfileProps, "mode" | "narrow">) {
  return (
    <>
      <RouteProfile {...props} mode="wide" className="max-md:hidden" />
      <RouteProfile {...props} mode="compact" className="md:hidden" />
    </>
  );
}
