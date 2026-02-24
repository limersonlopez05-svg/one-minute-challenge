import { useEffect, useState } from "react";
import axios from "axios";

export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const token = localStorage.getItem("token");

  const fetchDashboard = async () => {
    if (!token) {
      setError("No token found. Please login first.");
      return;
    }

    try {
      setError("");
      const res = await axios.get("http://localhost:5001/api/dashboard", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setDashboard(res.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load dashboard.");
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleComplete = async () => {
    if (!dashboard) return;

    try {
      setSubmitting(true);
      setError("");
      await axios.post(
        "http://localhost:5001/api/dashboard/complete",
        { dayIndex: dashboard.dayIndex },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      await fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to complete task.");
    } finally {
      setSubmitting(false);
    }
  };

  const streak = dashboard?.user?.current_streak ?? 0;
  const weeklyScore = dashboard?.completions?.length ?? 0;
  const habitLevel =
    streak >= 21 ? "Strong" : streak >= 7 ? "Building" : "Starting";

  if (error) return <div className="p-6 text-red-600">{error}</div>;
  if (!dashboard) return <div className="p-6">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-md">
          <h2 className="text-xl font-bold mb-2">Current Streak</h2>
          <p>{streak} days</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-md">
          <h2 className="text-xl font-bold mb-2">Habit Strength Level</h2>
          <p>{habitLevel}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-md">
          <h2 className="text-xl font-bold mb-2">Weekly Score</h2>
          <p>{weeklyScore}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-md">
          <h2 className="text-xl font-bold mb-2">Today's Task</h2>
          <p>{dashboard.todayTask}</p>
          <button
            onClick={handleComplete}
            disabled={submitting}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-xl disabled:opacity-60"
          >
            {submitting ? "Completing..." : "Complete"}
          </button>
        </div>
      </div>
    </div>
  );
}
