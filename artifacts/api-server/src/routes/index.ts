import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tradesRouter from "./trades";
import importRouter from "./import";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
// import must be mounted before trades so /trades/import is matched before /trades/:id
router.use(importRouter);
router.use(tradesRouter);
router.use(dashboardRouter);

export default router;
