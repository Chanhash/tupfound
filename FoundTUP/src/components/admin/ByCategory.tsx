import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { CategoryCount } from "../../types";

export default function ByCategory() {
    const [categories, setCategories] = useState<CategoryCount[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        api<{ categories: CategoryCount[] }>("/admin/categories")
            .then(({ categories }) => { setCategories(categories); setError(null); })
            .catch((e: Error) => setError(e.message));
    }, []);

    const reduceMotion = useReducedMotion();
    const sorted = [...(categories ?? [])].sort((a, b) => b.count - a.count);
    const max = Math.max(1, ...sorted.map((c) => c.count));

    return (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-full p-6">
            <p className="font-bricolage text-3xl font-extrabold mb-4">By category</p>

            {error && <p className="font-nunito text-sm text-red-800 mb-2">Couldn't load categories: {error}</p>}
            {categories && categories.length === 0 && !error && (
                <p className="font-nunito text-[#5B5A4A]">No categorized items yet.</p>
            )}

            <ul className="flex flex-col gap-4 font-nunito">
                {sorted.map((c, i) => {
                    const width = `${(c.count / max) * 100}%`;
                    return (
                        <motion.li initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} key={c.name} className="flex flex-col gap-1.5">
                            <div className="flex justify-between font-extrabold">
                                <span>{c.name}</span>
                                <span className="text-[#3A3B30] tabular-nums">{c.count}</span>
                            </div>
                            <div
                                className="h-3.5 overflow-hidden rounded-full border-2 border-[#23261C] bg-[#EFE8D2]"
                                role="progressbar"
                                aria-label={c.name}
                                aria-valuenow={c.count}
                                aria-valuemin={0}
                                aria-valuemax={max}
                            >
                                <motion.div
                                    className="h-full bg-[#5E9440]"
                                    initial={{ width: reduceMotion ? width : 0 }}
                                    animate={{ width }}
                                    transition={{ duration: 0.9, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                                />
                            </div>
                        </motion.li>
                    );
                })}
            </ul>
        </motion.div>
    );
}
