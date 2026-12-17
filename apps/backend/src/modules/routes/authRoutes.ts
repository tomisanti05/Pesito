import { Router } from "express";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import {
  changePassword,
  forgotPassword,
  login,
  me,
  register,
  resendVerification,
  resetPassword,
  verify,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/verify", verify);
router.post("/resend-verification", resendVerification);

router.get("/me", authMiddleware, me);
router.post("/change-password", authMiddleware, changePassword);

export default router;
