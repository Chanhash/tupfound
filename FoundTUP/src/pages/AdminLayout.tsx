import AdminSidebar from "../components/admin/AdminSidebar";
import { Outlet } from "react-router";

export default function AdminDashboard() {
    return (
        <div className="grid min-h-screen grid-cols-1 bg-[#F3EEDF] xl:grid-cols-[275px_minmax(0,1fr)]">
            <AdminSidebar />
            <main className="min-w-0">
                <Outlet />
            </main>
        </div>
    );
}
