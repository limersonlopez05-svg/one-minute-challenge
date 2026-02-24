import jwt from "jsonwebtoken";
import { findUserById } from "../lib/store.js";

export const protect = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Not authorized" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
};

export const requireAdmin = async (req, res, next) => {
  try {
    const claimSaysAdmin = req.user?.is_admin === true;
    if (claimSaysAdmin) return next();

    const user = await findUserById(req.user?.id);
    if (!user?.is_admin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    req.user.is_admin = true;
    next();
  } catch {
    res.status(403).json({ message: "Admin access required" });
  }
};
