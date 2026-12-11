import { isUkAcademicEmail } from "@umbil/shared";

export { isUkAcademicEmail };

/**
 * Automatic .ac.uk Pro unlocks are retired.
 * Student access is the £4.99 plan. A university email does not set is_pro.
 */
export const ensureStudentPro = async (
  _userId: string,
  _profileEmail: string | null | undefined,
  isPro: boolean
): Promise<boolean> => isPro;
