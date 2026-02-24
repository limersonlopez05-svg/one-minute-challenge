import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createUser, findUserByEmail } from "../lib/store.js";

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, is_admin: Boolean(user.is_admin) },
    process.env.JWT_SECRET
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safeUser } = user;
  return safeUser;
}

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password, grade_level, section, admin_code } = req.body;

    const hashed = await bcrypt.hash(password, 10);
    const isAdmin =
      Boolean(process.env.ADMIN_SIGNUP_CODE) &&
      admin_code === process.env.ADMIN_SIGNUP_CODE;

    const user = await createUser({
      name,
      email,
      password_hash: hashed,
      grade_level,
      section,
      is_admin: isAdmin,
    });
    const token = signToken(user);

    res.json({ token, user: sanitizeUser(user) });
  } catch (error) {
    if (error.code === "DUPLICATE_EMAIL") {
      return res.status(400).json({ message: "Email already exists" });
    }

    res.status(500).json({ message: error.message || "Signup failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await findUserByEmail(email);
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(400).json({ message: "Invalid credentials" });

    const token = signToken(user);

    res.json({ token, user: sanitizeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || "Login failed" });
  }
});

export default router;
