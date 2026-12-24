// (review 12-24) A download stopped because the phone is full was told as «انقطع الاتصال», and tried again for nothing.
export const isFull = (e: unknown) => (e as { name?: string } | null)?.name === "QuotaExceededError";
export const FULL_MSG = "لا مساحة كافية على الجهاز لإكمال التحميل. احذف تحميلات لا تحتاجها أو أفرغ مساحة، ثم أكمل التحميل.";
