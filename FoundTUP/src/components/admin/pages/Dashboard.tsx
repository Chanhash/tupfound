import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";

import WeeklyChart from "../WeeklyChart";
import ReportsToReview from "../ReportsToReview";
import RetrievalRequests from "../RetrievalRequests";
import ByCategory from "../ByCategory";
import Odometer from "../../Odometer";
import { StatCardSkeleton, JourneySkeleton, ChartSkeleton, ReviewListSkeleton, TableSkeleton, CategorySkeleton } from "../../Skeleton";
import { BackPlates, FootprintTrail, Egg, Hatchling } from "../../FindlyArt";

import { api } from "../../../lib/api";
import type { AdminStats } from "../../../types";

export default function Dashboard() {
    
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        api<AdminStats>("/admin/stats")
            .then((data) => { if (!cancelled) setStats(data); })
            .catch((e: Error) => { if (!cancelled) setError(e.message); });
        return () => { cancelled = true; };
    }, []);

    const refreshStats = useCallback(() => {
        api<AdminStats>("/admin/stats").then(setStats).catch(() => {});
    }, []);

    const isLoading = stats === null && error === null;


    return (
        <div className="grid min-w-0 grid-cols-1 gap-4 p-4 font-bricolage sm:grid-cols-2 sm:gap-5 sm:p-6 xl:grid-cols-12 xl:gap-6 xl:p-10">
            <div className="col-span-full min-w-0">
                <p className="font-gaegu text-2xl font-bold text-[#5E9440] sm:text-3xl">Welcome back, keeper of lost things</p>
                <p className="text-3xl font-extrabold sm:text-4xl xl:text-5xl">Admin dashboard</p>
                {error && <p className="font-nunito text-sm text-red-800 mt-2">Couldn't load dashboard data: {error}</p>}
            </div>
            <div className="col-span-full flex min-w-0 flex-wrap items-center gap-3 mb-5">
                <input
                    type="text"
                    placeholder="Dig up an item, ID or owner..."
                    className="min-w-0 basis-full rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-4 py-3 sm:flex-1">
                </input>
            </div>

            {/* Lost Items */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#F8D9C6] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-3">
                <div className="relative">
                    <BackPlates className="absolute -top-8 left-6 h-8 w-auto" fill="#D9774A" />
                </div>
                <AnimatePresence mode="wait">
                    {isLoading ? (
                        <motion.div key="skel" exit={{ opacity: 0 }} className="h-full">
                            <StatCardSkeleton />
                        </motion.div>
                    ) : (
                        <motion.div key="data" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-4 sm:p-5">
                            <p className="font-nunito font-extrabold text-lg text-[#6E2E12]">Lost items</p>
                            <p className="text-6xl font-bricolage font-extrabold sm:text-7xl xl:text-8xl">
                                {stats ? <Odometer value={stats.lost} /> : "–"}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Found Items */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#DCEFC6] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-3">
                <div className="relative">
                    <BackPlates className="absolute -top-8 left-6 h-8 w-auto" fill="#5E9440" />
                </div>
                <AnimatePresence mode="wait">
                    {isLoading ? (
                        <motion.div key="skel" exit={{ opacity: 0 }} className="h-full">
                            <StatCardSkeleton />
                        </motion.div>
                    ) : (
                        <motion.div key="data" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-4 sm:p-5">
                            <p className="font-nunito font-extrabold text-lg text-[#6E2E12]">Found items</p>
                            <p className="text-6xl font-bricolage font-extrabold sm:text-7xl xl:text-8xl">
                                {stats ? <Odometer value={stats.found} /> : "–"}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Pending */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FBE7A6] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-3">
                <div className="relative">
                    <BackPlates className="absolute -top-8 left-6 h-8 w-auto" fill="#F2B544" />
                </div>
                <AnimatePresence mode="wait">
                    {isLoading ? (
                        <motion.div key="skel" exit={{ opacity: 0 }} className="h-full">
                            <StatCardSkeleton />
                        </motion.div>
                    ) : (
                        <motion.div key="data" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-4 sm:p-5">
                            <p className="font-nunito font-extrabold text-lg text-[#6E2E12]">Pending reports</p>
                            <p className="text-6xl font-bricolage font-extrabold sm:text-7xl xl:text-8xl">
                                {stats ? <Odometer value={stats.reported} /> : "–"}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Retrieved */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#CFE6F2] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-3">
                <div className="relative">
                    <BackPlates className="absolute -top-8 left-6 h-8 w-auto" fill="#6AAED0" />
                </div>
                <AnimatePresence mode="wait">
                    {isLoading ? (
                        <motion.div key="skel" exit={{ opacity: 0 }} className="h-full">
                            <StatCardSkeleton />
                        </motion.div>
                    ) : (
                        <motion.div key="data" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-4 sm:p-5">
                            <p className="font-nunito font-extrabold text-lg text-[#6E2E12]">Retrieved items</p>
                            <p className="text-6xl font-bricolage font-extrabold sm:text-7xl xl:text-8xl">
                                {stats ? <Odometer value={stats.retrieved} /> : "–"}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Item journey */}
            <div className="col-span-full min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] shadow-[4px_4px_0px_#000000]">
                {isLoading
                    ? <JourneySkeleton />
                    : <div className="p-4 text-bricolage sm:p-6">
                        <p className="font-bricolage text-2xl font-extrabold sm:text-3xl">
                            Item journey
                            <span className="mt-1 block font-gaegu text-xl text-[#5B5A4A] sm:ml-4 sm:mt-0 sm:inline sm:text-2xl">every item spawns as an egg...</span>
                        </p>
                        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
                            <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E2DBC4] xl:h-60">
                                <Egg className="w-20 h-20" />
                                <p className="font-extrabold">1 · Reported</p>
                                {stats ? <Odometer className="font-extrabold text-5xl" value={stats.reported} /> : "–"}
                                <p className="text-sm text-[#5B5A4A]">Waiting for review</p>
                            </div>
                            <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E2DBC4] xl:h-60">
                                <Egg className="w-20 h-20" stage="registered" />
                                <p className="font-extrabold">2 · Registered</p>
                                {stats ? <Odometer className="font-extrabold text-5xl" value={stats.registered} /> : "–"}
                                <p className="text-sm text-[#5B5A4A]">Logged as lost or found</p>
                            </div>
                            <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E2DBC4] xl:h-60">
                                <Egg className="w-20 h-20" stage="matched" />
                                <p className="font-extrabold">3 · Matched</p>
                                {stats ? <Odometer className="font-extrabold text-5xl" value={stats.matched} /> : "–"}
                                <p className="text-sm text-[#5B5A4A]">Owner asked for it</p>
                            </div>
                            <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E2DBC4] xl:h-60">
                                <Egg className="w-20 h-20" stage="ready" />
                                <p className="font-extrabold">4 · Ready</p>
                                {stats ? <Odometer className="font-extrabold text-5xl" value={stats.ready} /> : "–"}
                                <p className="text-sm text-[#5B5A4A]">Verified, set for pickup</p>
                            </div>
                            <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-[#23261C] bg-[#DCEFC6] xl:h-60">
                                <Hatchling className="w-20 h-20" />
                                <p className="font-extrabold">5 · Retrieved</p>
                                {stats ? <Odometer className="font-extrabold text-5xl" value={stats.retrieved} /> : "–"}
                                <p className="text-sm text-[#5B5A4A]">Hatched! Back home</p>
                            </div>
                        </motion.div>
                        <div className="mt-5">
                            <FootprintTrail />
                        </div>
                    </div>}
            </div>

            {/* This week chart */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-6">
                {isLoading ? <ChartSkeleton /> : <WeeklyChart />}
            </div>

            {/* Reports to review */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] shadow-[4px_4px_0px_#000000] sm:col-span-1 xl:col-span-6">
                {isLoading ? <ReviewListSkeleton /> : <ReportsToReview onReviewed={refreshStats} />}
            </div>

            {/* Retrieval requests */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] shadow-[4px_4px_0px_#000000] sm:col-span-2 xl:col-span-8">
                {isLoading ? <TableSkeleton /> : <RetrievalRequests />}
            </div>

            {/* By category */}
            <div className="min-w-0 rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] shadow-[4px_4px_0px_#000000] sm:col-span-2 xl:col-span-4">
                {isLoading ? <CategorySkeleton /> : <ByCategory />}
            </div>

        </div>
    )
}