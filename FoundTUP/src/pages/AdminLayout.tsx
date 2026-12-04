import AdminSidebar from "../components/admin/AdminSidebar";
import { Outlet } from "react-router";

export default function AdminDashboard() {
    return (
        <div className="grid grid-cols-[275px_1fr] min-h-screen bg-[#F3EEDF]">
            <AdminSidebar />
            <main>
                <Outlet />
            </main>
        </div>
    );
}
