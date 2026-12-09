import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import {
  AdminProfessionalApplicationsResponse,
  GetPharmacistLicenseResponse,
  ListProfessionalApplicationsForReviewQueryParams,
  ReviewPharmacistLicenseBody,
  ReviewPharmacistLicenseParams,
  ReviewPharmacistLicenseResponse,
  ReviewProfessionalApplicationBody,
  ReviewProfessionalApplicationParams,
  ReviewProfessionalApplicationResponse,
  type ApprovalStatus,
  type ReviewProfessionalApplicationRequest,
  type ReviewPharmacistLicenseRequest,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validateBody, validatedBody } from "../middlewares/validate-body";
import { AuthError } from "../lib/auth/errors";
import { getMaxLicenseFileSizeBytes } from "../lib/private-storage";
import {
  downloadAuthorizedPharmacistLicense,
  getPharmacistLicenseStatus,
  reviewPharmacistLicenseDocument,
  uploadPharmacistLicenseDocument,
} from "../services/pharmacist-license-service";
import {
  listProfessionalApplicationsForReview,
  reviewProfessionalApplication,
} from "../services/professional-registration-service";

const router: IRouter = Router();

router.get("/admin/professional-applications", authenticate, async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = ListProfessionalApplicationsForReviewQueryParams.safeParse(
    req.query,
  );
  if (!parsed.success) {
    throw new AuthError(400, "INVALID_STATUS", "Invalid application status.");
  }
  const response: AdminProfessionalApplicationsResponse =
    await listProfessionalApplicationsForReview(
      userId,
      parsed.data.status as ApprovalStatus | undefined,
    );
  res.json(
    response,
  );
});

router.post(
  "/admin/professional-applications/:userId/review",
  authenticate,
  validateBody(ReviewProfessionalApplicationBody.strict()),
  async (req, res) => {
    const { userId: adminUserId } = res.locals.auth as AuthContext;
    const parsed = ReviewProfessionalApplicationParams.safeParse(req.params);
    if (!parsed.success) {
      throw new AuthError(400, "INVALID_USER_ID", "Invalid application ID.");
    }
    res.json(
      ReviewProfessionalApplicationResponse.parse(
        await reviewProfessionalApplication({
          adminUserId,
          targetUserId: parsed.data.userId,
          input: validatedBody<ReviewProfessionalApplicationRequest>(res),
        }),
      ),
    );
  },
);

function handleMultipartUpload(req: Request, res: Response, next: NextFunction) {
  const maxBytes = getMaxLicenseFileSizeBytes();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
    },
  }).single("document");

  upload(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return next(
        new AuthError(
          400,
          "FILE_TOO_LARGE",
          `Document exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
        ),
      );
    }
    return next(
      new AuthError(
        400,
        "UPLOAD_INVALID",
        "Could not process the uploaded file.",
      ),
    );
  });
}

router.get("/account/pharmacist-license", authenticate, async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  res.json(
    GetPharmacistLicenseResponse.parse(
      await getPharmacistLicenseStatus(userId),
    ),
  );
});

router.post(
  "/account/pharmacist-license",
  authenticate,
  handleMultipartUpload,
  async (req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const file = req.file;
    if (!file) {
      throw new AuthError(
        400,
        "NO_FILE_SELECTED",
        "Select a PDF, JPG, or PNG license document to upload.",
      );
    }

    const result = await uploadPharmacistLicenseDocument({
      userId,
      buffer: file.buffer,
      originalFilename: file.originalname,
      declaredMimeType: file.mimetype,
    });

    res.status(201).json(GetPharmacistLicenseResponse.parse(result));
  },
);

router.get(
  "/account/pharmacist-license/:documentId/download",
  authenticate,
  async (req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const parsed = ReviewPharmacistLicenseParams.safeParse(req.params);
    if (!parsed.success) {
      throw new AuthError(400, "INVALID_DOCUMENT_ID", "Invalid document ID.");
    }

    const file = await downloadAuthorizedPharmacistLicense({
      requesterUserId: userId,
      documentId: parsed.data.documentId,
    });

    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${file.filename.replace(/"/g, "")}"`,
    );
    res.send(file.buffer);
  },
);

router.post(
  "/admin/pharmacist-licenses/:documentId/review",
  authenticate,
  validateBody(ReviewPharmacistLicenseBody.strict()),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const parsed = ReviewPharmacistLicenseParams.safeParse(req.params);
    if (!parsed.success) {
      throw new AuthError(400, "INVALID_DOCUMENT_ID", "Invalid document ID.");
    }

    const result = await reviewPharmacistLicenseDocument({
      adminUserId: userId,
      documentId: parsed.data.documentId,
      input: validatedBody<ReviewPharmacistLicenseRequest>(res),
    });

    res.json(ReviewPharmacistLicenseResponse.parse(result));
  },
);

export default router;
