import type { NextFunction, Request, Response } from 'express';
import { actorFrom } from '../../../../../shared/auth/backend/sessionAuth.js';
import {
  authorizedChildFrom,
  guardianLinksFrom,
  parentProfileFrom,
} from '../middleware/parentAuth.js';
import {
  acknowledgeParentNotification,
  createAdditionalGuardianLink,
  createParentInquiry,
  getChildAcademics,
  getChildAttendance,
  getChildFees,
  getChildLibrary,
  getChildOverview,
  getChildResults,
  getParentContext,
  listGuardianLinkCandidates,
  listParentInquiries,
  listParentNotifications,
  listScopedGuardianInquiries,
  listScopedGuardianLinks,
  listVerifiedChildrenOverview,
  ParentServiceError,
  provisionParentWithLink,
  publishParentNotificationByStaff,
  respondToGuardianInquiry,
  updateGuardianLinkScopes,
  updateGuardianLinkVerification,
  updateOwnParentProfile,
} from '../services/parentService.js';
import {
  attendanceQuerySchema,
  createGuardianLinkSchema,
  createInquirySchema,
  guardianLinksListQuerySchema,
  inquiriesQuerySchema,
  notificationsQuerySchema,
  objectIdSchema,
  provisionParentSchema,
  publishParentNotificationSchema,
  respondInquirySchema,
  resultsQuerySchema,
  scopesPatchSchema,
  updateParentProfileSchema,
  verifyGuardianLinkSchema,
} from '../validators.js';

/**
 * Purpose: Map ParentServiceError exceptions to clean JSON HTTP error responses or delegate unexpected errors to Express.
 * Inputs: Unknown caught error, Express Response, and NextFunction.
 * Outputs: None.
 * Side Effects: Sends HTTP error response or invokes next(error).
 */
function handleServiceError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof ParentServiceError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  next(error);
}

/**
 * Purpose: Return the authenticated guardian's profile, verified linked children, pending link summaries, and unread count.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope containing parent context.
 * Side Effects: Reads ParentProfile, GuardianStudentLink, StudentProfile, and ParentNotification via service.
 */
export async function handleGetContext(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getParentContext(parentProfileFrom(res), guardianLinksFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return overview summaries for all verified children linked to the authenticated guardian.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope containing array of verified child overviews.
 * Side Effects: Reads StudentProfile, AttendanceRecord, and exam/fee contracts via service.
 */
export async function handleListChildren(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listVerifiedChildrenOverview(guardianLinksFrom(res));
    res.json({ data: { items } });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return the read-only academic progress, attendance, co-guardians, and alerts overview for one verified child.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope with child overview data.
 * Side Effects: Reads child records via parentService.
 */
export async function handleGetChildOverview(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getChildOverview(authorizedChildFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return read-only attendance statistics and upcoming holidays for one verified child.
 * Inputs: Express Request (with optional scope and month query params), Response, NextFunction.
 * Outputs: JSON envelope with child attendance breakdown.
 * Side Effects: Queries attendance and holiday collections via parentService.
 */
export async function handleGetChildAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = attendanceQuerySchema.parse(req.query);
    const data = await getChildAttendance(authorizedChildFrom(res), query.scope, query.month);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return read-only enrolled courses, assignment statuses, and timetable for one verified child.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope with child academic progress data.
 * Side Effects: Queries enrollment, course, assignment, and timetable collections via parentService.
 */
export async function handleGetChildAcademics(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getChildAcademics(authorizedChildFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return read-only published examination results and upcoming exams for one verified child.
 * Inputs: Express Request (with optional semester query param), Response, NextFunction.
 * Outputs: JSON envelope with child exam contract data.
 * Side Effects: Queries nishta-exam contract via parentService.
 */
export async function handleGetChildResults(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = resultsQuerySchema.parse(req.query);
    const data = await getChildResults(authorizedChildFrom(res), query.semester);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return read-only authorized fee invoices, balances, and receipts for one verified child.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope with child fee contract data.
 * Side Effects: Queries yash-finance contract via parentService.
 */
export async function handleGetChildFees(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getChildFees(authorizedChildFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return read-only library book issues and overdue fine summary for one verified child.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope with child library contract data.
 * Side Effects: Queries saurabh-library contract via parentService.
 */
export async function handleGetChildLibrary(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getChildLibrary(authorizedChildFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return notifications and announcements scoped to the parent's verified children.
 * Inputs: Express Request (studentId, category filters), Response, NextFunction.
 * Outputs: JSON envelope with notification items and unread count.
 * Side Effects: Queries ParentNotification and StudentAnnouncement via parentService.
 */
export async function handleListNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = notificationsQuerySchema.parse(req.query);
    const data = await listParentNotifications(
      parentProfileFrom(res),
      guardianLinksFrom(res),
      query.studentId,
      query.category,
    );
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Acknowledge a parent notification as read without modifying any student academic or financial data.
 * Inputs: Express Request (notificationId param), Response, NextFunction.
 * Outputs: JSON envelope confirming acknowledgement.
 * Side Effects: Updates acknowledgedByParentIds on ParentNotification.
 */
export async function handleAcknowledgeNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const notificationId = objectIdSchema.parse(req.params.notificationId);
    const data = await acknowledgeParentNotification(
      parentProfileFrom(res),
      guardianLinksFrom(res),
      notificationId,
    );
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: List guardian-student links within the authenticated staff member's authorized scope.
 * Inputs: Express Request (status, q, page, limit query params), Response, NextFunction.
 * Outputs: JSON envelope with paginated guardian links.
 * Side Effects: Queries StudentProfile, GuardianStudentLink, ParentProfile, and User collections.
 */
export async function handleListGuardianLinks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = guardianLinksListQuerySchema.parse(req.query);
    const data = await listScopedGuardianLinks(actorFrom(res), query);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Return active student and parent profile candidates for guardian linking within staff scope.
 * Inputs: Express Request, Response, NextFunction.
 * Outputs: JSON envelope with student and parent candidate lists.
 * Side Effects: Queries StudentProfile and ParentProfile collections.
 */
export async function handleListCandidates(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await listGuardianLinkCandidates(actorFrom(res));
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Provision a new Parent user account, ParentProfile, and initial GuardianStudentLink with one-time temporary credentials.
 * Inputs: Express Request (validated provisionParentSchema body), Response, NextFunction.
 * Outputs: HTTP 201 JSON envelope with loginId, initialPassword, parentProfileId, and linkId (Cache-Control: no-store).
 * Side Effects: Creates User, ParentProfile, GuardianStudentLink, and AuditLog documents.
 */
export async function handleProvisionParent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = provisionParentSchema.parse(req.body);
    const data = await provisionParentWithLink(actorFrom(res), input);
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Link an existing active ParentProfile to an additional student or co-guardian relationship.
 * Inputs: Express Request (validated createGuardianLinkSchema body), Response, NextFunction.
 * Outputs: HTTP 201 JSON envelope with created link summary.
 * Side Effects: Creates GuardianStudentLink and AuditLog documents.
 */
export async function handleCreateGuardianLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = createGuardianLinkSchema.parse(req.body);
    const data = await createAdditionalGuardianLink(actorFrom(res), input);
    res.status(201).json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Update the verification status (verified, rejected, revoked, pending) of an existing guardian-student link.
 * Inputs: Express Request (linkId param and verifyGuardianLinkSchema body), Response, NextFunction.
 * Outputs: JSON envelope with updated verification details.
 * Side Effects: Updates GuardianStudentLink and records AuditLog entry.
 */
export async function handleVerifyGuardianLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const linkId = objectIdSchema.parse(req.params.linkId);
    const input = verifyGuardianLinkSchema.parse(req.body);
    const data = await updateGuardianLinkVerification(actorFrom(res), linkId, input);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Update read-only information scopes on a guardian-student link while preserving read_only access mode.
 * Inputs: Express Request (linkId param and scopesPatchSchema body), Response, NextFunction.
 * Outputs: JSON envelope with updated scopes.
 * Side Effects: Updates GuardianStudentLink and records AuditLog entry.
 */
export async function handleUpdateLinkScopes(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const linkId = objectIdSchema.parse(req.params.linkId);
    const patch = scopesPatchSchema.parse(req.body);
    const data = await updateGuardianLinkScopes(actorFrom(res), linkId, patch);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Update the authenticated guardian's own contact preferences without touching any student records.
 * Inputs: Express Request (validated updateParentProfileSchema body), Response, NextFunction.
 * Outputs: JSON envelope with updated ParentProfile summary.
 * Side Effects: Updates ParentProfile via parentService.
 */
export async function handleUpdateOwnProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const patch = updateParentProfileSchema.parse(req.body);
    const data = await updateOwnParentProfile(parentProfileFrom(res), patch);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: List inquiries and PTM requests submitted by the authenticated guardian for verified children.
 * Inputs: Express Request (status and studentId query filters), Response, NextFunction.
 * Outputs: JSON envelope with inquiry list.
 * Side Effects: Queries GuardianInquiry via parentService.
 */
export async function handleListParentInquiries(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = inquiriesQuerySchema.parse(req.query);
    const items = await listParentInquiries(parentProfileFrom(res), guardianLinksFrom(res), query);
    res.json({ data: { items } });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Submit a new guardian inquiry or PTM request for a verified linked child.
 * Inputs: Express Request (validated createInquirySchema body), Response, NextFunction.
 * Outputs: HTTP 201 JSON envelope with created inquiry summary.
 * Side Effects: Inserts GuardianInquiry document via parentService.
 */
export async function handleCreateParentInquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = createInquirySchema.parse(req.body);
    const data = await createParentInquiry(parentProfileFrom(res), guardianLinksFrom(res), input);
    res.status(201).json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: List guardian inquiries within the acting staff member's authorized department or class scope.
 * Inputs: Express Request (optional status query filter), Response, NextFunction.
 * Outputs: JSON envelope with scoped guardian inquiries.
 * Side Effects: Queries GuardianInquiry via parentService.
 */
export async function handleListScopedInquiries(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = inquiriesQuerySchema.parse(req.query);
    const items = await listScopedGuardianInquiries(actorFrom(res), query.status);
    res.json({ data: { items } });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Record a staff response to a guardian inquiry within scope and audit the action.
 * Inputs: Express Request (inquiryId param and validated respondInquirySchema body), Response, NextFunction.
 * Outputs: JSON envelope with updated inquiry response summary.
 * Side Effects: Updates GuardianInquiry and inserts AuditLog via parentService.
 */
export async function handleRespondInquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const inquiryId = objectIdSchema.parse(req.params.inquiryId);
    const input = respondInquirySchema.parse(req.body);
    const data = await respondToGuardianInquiry(actorFrom(res), inquiryId, input);
    res.json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}

/**
 * Purpose: Publish a ParentNotification from authorized staff to a student's verified guardians or college-wide parents.
 * Inputs: Express Request (validated publishParentNotificationSchema body), Response, NextFunction.
 * Outputs: HTTP 201 JSON envelope with created notification summary.
 * Side Effects: Inserts ParentNotification and AuditLog via parentService.
 */
export async function handlePublishParentNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = publishParentNotificationSchema.parse(req.body);
    const data = await publishParentNotificationByStaff(actorFrom(res), input);
    res.status(201).json({ data });
  } catch (error) {
    handleServiceError(error, res, next);
  }
}
