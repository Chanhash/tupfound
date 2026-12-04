export type Role = "user" | "admin";

export type User = {
    id: string;
    email: string;
    role: Role;
    displayName: string | null;
    username: string | null;
};

export type RegisterInput = {
    email: string;
    password: string;
    displayName: string;
    username: string;
};

export type AdminStats = { 
    reported: number, 
    registered: number,
    lost: number, 
    found: number, 
    matched: number, 
    ready: number, 
    retrieved: number,
    claimed: number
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

export type Category = { id: number; name: string };

export type FoundItem = {
    id: number;
    name: string;
    location: string | null;
    date: string;
    categoryId: number | null;
    category: string | null;
    requested: boolean;
    mine: boolean;
};

export type ItemStage = "reported" | "registered" | "matched" | "ready" | "retrieved";

export type MyEntry = {
    key: string;
    kind: "lost_report" | "found_report" | "retrieval_request";
    name: string;
    status: ItemStage | RetrievalStatus;
    created_at: string;
};

export type ReportInput = {
    type: "lost" | "found";
    name: string;
    categoryId: number | null;
    occurredOn: string | null;
    location: string | null;
    description: string | null;
    heldAt: "desk" | "reporter" | null;
};
