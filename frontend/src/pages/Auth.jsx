import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const initialForm = {
  name: "",
  email: "",
  password: "",
  grade_level: "",
  section: "",
};

export default function Auth() {
  const [isSignup, setIsSignup] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setSubmitting(true);
      const endpoint = isSignup ? "signup" : "login";
      const payload = isSignup
        ? form
        : { email: form.email, password: form.password };

      const res = await axios.post(
        `http://localhost:5001/api/auth/${endpoint}`,
        payload
      );

      localStorage.setItem("token", res.data.token);
      navigate("/dashboard", { replace: true });
      window.location.reload();
    } catch (err) {
      const apiData = err.response?.data;
      const message =
        apiData?.message ||
        (typeof apiData === "string" ? apiData : "Authentication failed.");
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md bg-white rounded-2xl shadow-md p-6 space-y-4"
      >
        <h1 className="text-2xl font-bold">
          {isSignup ? "Create Account" : "Login"}
        </h1>

        {isSignup && (
          <input
            className="w-full border rounded-lg px-3 py-2"
            name="name"
            placeholder="Name"
            value={form.name}
            onChange={onChange}
            required
          />
        )}

        <input
          className="w-full border rounded-lg px-3 py-2"
          name="email"
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={onChange}
          required
        />

        <input
          className="w-full border rounded-lg px-3 py-2"
          name="password"
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={onChange}
          required
        />

        {isSignup && (
          <>
            <input
              className="w-full border rounded-lg px-3 py-2"
              name="grade_level"
              placeholder="Grade Level"
              value={form.grade_level}
              onChange={onChange}
              required
            />
            <input
              className="w-full border rounded-lg px-3 py-2"
              name="section"
              placeholder="Section"
              value={form.section}
              onChange={onChange}
              required
            />
          </>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white py-2 rounded-lg disabled:opacity-60"
        >
          {submitting
            ? "Please wait..."
            : isSignup
              ? "Sign Up"
              : "Login"}
        </button>

        <button
          type="button"
          className="w-full text-blue-600"
          onClick={() => {
            setError("");
            setIsSignup((prev) => !prev);
          }}
        >
          {isSignup
            ? "Already have an account? Login"
            : "No account yet? Sign up"}
        </button>
      </form>
    </div>
  );
}
