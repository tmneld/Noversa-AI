import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import filesRouter from "./files";
import foldersRouter from "./folders";
import sharesRouter from "./shares";
import jobsRouter from "./jobs";
import openaiRouter from "./openai";
import orgsRouter from "./orgs";
import invitesRouter from "./invites";
import teamsRouter from "./teams";
import dashboardRouter from "./dashboard";
import billingRouter from "./billing";
import commentsRouter from "./comments";
import alertsRouter from "./alerts";
import latexRouter from "./latex";
import preferencesRouter from "./preferences";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(sharesRouter);
router.use(foldersRouter);
router.use(filesRouter);
router.use(commentsRouter);
router.use(jobsRouter);
router.use(openaiRouter);
router.use(orgsRouter);
router.use(invitesRouter);
router.use(teamsRouter);
router.use(dashboardRouter);
router.use(billingRouter);
router.use(alertsRouter);
router.use(latexRouter);
router.use(preferencesRouter);

export default router;
