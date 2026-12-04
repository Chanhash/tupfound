import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { WeeklyItem } from "../../types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LOST = "#D9774A";
const FOUND = "#6FA34B";

type DayCount = { lost: number; found: number };

function startOfWeek(now = new Date()): Date {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const offset = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
    d.setDate(d.getDate() - offset);
    return d;
}

function bucket(items: WeeklyItem[]): DayCount[] {
    const days: DayCount[] = DAYS.map(() => ({ lost: 0, found: 0 }));
    for (const item of items) {
        const idx = (new Date(item.created_at).getDay() + 6) % 7;
        days[idx][item.type] += 1;
    }
    return days;
}

const PLOT_H = 260;
const Y_AXIS_W = 32;

function niceTicks(max: number, count = 4): number[] {
    const raw = Math.max(1, max) / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
    const stepInt = Math.max(1, Math.ceil(step));
    const top = Math.ceil(Math.max(1, max) / stepInt) * stepInt;
    const ticks: number[] = [];
    for (let v = 0; v <= top; v += stepInt) ticks.push(v);
    return ticks;
}

function Bar({ value, top, color, delay }: { value: number; top: number; color: string; delay: number }) {
    const h = Math.max(6, (value / top) * PLOT_H);
    return (
        <motion.div
            title={`${value}`}
            initial={{ height: 0 }}
            animate={{ height: h }}
            transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
            className="w-3 rounded-t-full border-2 border-b-0 border-[#23261C] sm:w-4"
            style={{ backgroundColor: color }}
        />
    );
}

export default function WeeklyChart() {
    const [days, setDays] = useState<DayCount[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const from = startOfWeek().toISOString();
        api<{ items: WeeklyItem[] }>(`/admin/weekly?from=${encodeURIComponent(from)}`)
            .then(({ items }) => { if (!cancelled) setDays(bucket(items)); })
            .catch((e: Error) => { if (!cancelled) setError(e.message); });
        return () => { cancelled = true; };
    }, []);

    const max = days ? Math.max(...days.flatMap((d) => [d.lost, d.found])) : 0;
    const ticks = niceTicks(max);
    const top = ticks[ticks.length - 1];

    return (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex h-full min-w-0 flex-col p-4 sm:p-6">
            <div className="flex items-center justify-between">
                <p className="font-bricolage text-2xl font-extrabold sm:text-3xl">This week</p>
                <div className="flex gap-2 font-nunito text-xs font-bold text-[#5B5A4A] sm:gap-4 sm:text-sm">
                    <span className="flex items-center gap-1.5 sm:gap-2">
                        <span className="h-3 w-3 rounded-md border-2 border-[#23261C] sm:h-4 sm:w-4" style={{ backgroundColor: LOST }} />
                        Lost
                    </span>
                    <span className="flex items-center gap-1.5 sm:gap-2">
                        <span className="h-3 w-3 rounded-md border-2 border-[#23261C] sm:h-4 sm:w-4" style={{ backgroundColor: FOUND }} />
                        Found
                    </span>
                </div>
            </div>

            {error ? (
                <p className="font-nunito text-sm text-red-800 mt-4">Couldn't load this week: {error}</p>
            ) : (
                <div className="mt-5 min-w-0 sm:mt-8">
                    <div className="flex">
                        <div className="relative font-nunito font-bold text-xs text-[#5B5A4A]" style={{ width: Y_AXIS_W, height: PLOT_H }}>
                            {ticks.map((t) => (
                                <span
                                    key={t}
                                    className="absolute right-2 translate-y-1/2"
                                    style={{ bottom: (t / top) * PLOT_H }}
                                >
                                    {t}
                                </span>
                            ))}
                        </div>

                        <div className="relative flex-1 border-b-2 border-[#23261C]" style={{ height: PLOT_H }}>
                            {ticks.slice(1).map((t) => (
                                <div
                                    key={t}
                                    className="absolute inset-x-0 border-t-2 border-dashed border-[#E2DBC4]"
                                    style={{ bottom: (t / top) * PLOT_H }}
                                />
                            ))}
                            <div className="relative flex h-full items-end justify-around">
                                {DAYS.map((day, i) => (
                                    <div key={day} className="flex items-end gap-1 sm:gap-1.5">
                                        {days ? (
                                            <>
                                                <Bar value={days[i].lost} top={top} color={LOST} delay={i * 0.05} />
                                                <Bar value={days[i].found} top={top} color={FOUND} delay={i * 0.05 + 0.03} />
                                            </>
                                        ) : (
                                            <>
                                                <div className="h-24 w-3 animate-pulse rounded-t-full bg-[#E2DBC4] sm:w-4" />
                                                <div className="h-40 w-3 animate-pulse rounded-t-full bg-[#E2DBC4] sm:w-4" />
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-around pt-3 font-nunito font-bold text-sm text-[#5B5A4A]" style={{ marginLeft: Y_AXIS_W }}>
                        {DAYS.map((day) => (
                            <span key={day} className="w-[38px] text-center">{day}</span>
                        ))}
                    </div>
                </div>
            )}
        </motion.div>
    );
}
