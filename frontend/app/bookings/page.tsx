"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Booking {
  id: string;
  customer_name: string;
  service: string;
  preferred_date: string;
  preferred_time: string;
  notes: string;
  status: string;
  created_at: string;
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);

  const load = () => apiFetch<Booking[]>("/api/bookings").then(setBookings);
  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/api/bookings/${id}?status=${status}`, { method: "PATCH" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold text-slate-100">Bookings</h1>
        <p className="text-slate-400 text-[17px]">Appointments collected via WhatsApp</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[16px]">
          <thead>
            <tr className="border-b border-slate-800 text-left text-slate-400 text-[14px] uppercase">
              <th className="pb-2 pr-4">Customer</th>
              <th className="pb-2 pr-4">Service</th>
              <th className="pb-2 pr-4">Date</th>
              <th className="pb-2 pr-4">Time</th>
              <th className="pb-2 pr-4">Status</th>
              <th className="pb-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id} className="border-b border-slate-800/50">
                <td className="py-3 pr-4 text-slate-200">{b.customer_name || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.service || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.preferred_date || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.preferred_time || "—"}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`text-[13px] px-2 py-1 rounded ${
                      b.status === "confirmed"
                        ? "bg-emerald-900 text-emerald-300"
                        : b.status === "cancelled"
                          ? "bg-red-900 text-red-300"
                          : "bg-yellow-900 text-yellow-300"
                    }`}
                  >
                    {b.status}
                  </span>
                </td>
                <td className="py-3 flex gap-2">
                  {b.status === "pending" && (
                    <>
                      <button
                        onClick={() => updateStatus(b.id, "confirmed")}
                        className="text-[15px] text-emerald-400 hover:text-emerald-300"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => updateStatus(b.id, "cancelled")}
                        className="text-[15px] text-red-400 hover:text-red-300"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {bookings.length === 0 && (
          <div className="text-center text-slate-600 py-8">No bookings yet</div>
        )}
      </div>
    </div>
  );
}
