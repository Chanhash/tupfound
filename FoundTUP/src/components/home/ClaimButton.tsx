import { motion } from "motion/react";
import type { FoundItem } from "../../types";
import type { ClaimState } from "./utils";

type ClaimButtonProps = {
    item: FoundItem;
    state: ClaimState;
    onClaim: (item: FoundItem) => void;
    className?: string;
};

export function ClaimButton({ item, state, onClaim, className = "" }: ClaimButtonProps) {
    const base = `h-11 rounded-xl border-2 border-[#23261C] font-extrabold text-sm ${className}`;

    if (item.mine) {
        return <span className={`${base} flex items-center justify-center bg-[#F3EEDF] text-[#4A4B3E]`}>You found this</span>;
    }
    if (item.requested) {
        return <span className={`${base} flex items-center justify-center bg-[#DCEFC6] text-[#23261C]`}>Request sent!</span>;
    }
    return (
        <motion.button
            type="button"
            onClick={() => onClaim(item)}
            disabled={state === "sending"}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className={`${base} bg-[#5E9440] text-white disabled:opacity-70`}
        >
            {state === "sending" ? "Sending…" : state === "error" ? "Try again" : "This is mine!"}
        </motion.button>
    );
}
