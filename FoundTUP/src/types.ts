export type Role = "user" | "admin";

export type User = { id: string; email: string; role: Role };

export type AdminStats = { 
    reported: number, 
    registered: number,
    lost: number, 
    found: number, 
    matched: number, 
    ready: number, 
    retrieved: number
};

export type WeeklyItem = { created_at: string; type: "lost" | "found" };

export type CategoryCount = { name: string; count: number };

export type RetrievalStatus = "pending" | "verifying" | "ready" | "retrieved" | "rejected";

export type RetrievalRequest = {
    id: number;
    item: string;
    claimant: string;
    created_at: string;
    status: RetrievalStatus;
};

export type PendingReport = {
    id: number;
    name: string;
    type: "lost" | "found";
    location: string | null;
    created_at: string;
};
