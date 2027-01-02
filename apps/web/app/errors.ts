// Only reviewed copy crosses the presentation boundary. Codes and field paths stay internal.
const copy = {
  PHYSICAL_STOCK: [
    "This medicine still has physical stock. Resolve it before removal.",
    "इस दवा का स्टॉक बाकी है। हटाने से पहले इसका हिसाब पूरा करें।",
  ],
  LINKED_INVENTORY: [
    "This medicine is still in your active inventory. Archive its inventory record first.",
    "यह दवा अभी सक्रिय स्टॉक में है। पहले इसका स्टॉक रिकॉर्ड संग्रहित करें।",
  ],
  DUPLICATE_MEDICINE: [
    "This medicine already exists in your catalogue. Check archived records too.",
    "यह दवा पहले से सूची में है। संग्रहित रिकॉर्ड भी देखें।",
  ],
  DUPLICATE_INVENTORY: [
    "This medicine already exists in your inventory. Check archived records too.",
    "यह दवा पहले से स्टॉक सूची में है। संग्रहित रिकॉर्ड भी देखें।",
  ],
  DUPLICATE_BATCH: [
    "This batch already exists. Review the existing batch before adding stock.",
    "यह बैच पहले से मौजूद है। स्टॉक जोड़ने से पहले बैच देखें।",
  ],
  DUPLICATE_MEMBER: [
    "This person is already a member of your pharmacy. Review their access in Staff Management.",
    "यह व्यक्ति आपकी फ़ार्मेसी का सदस्य है। कर्मचारी प्रबंधन में उनकी पहुँच देखें।",
  ],
  DUPLICATE_INVITE: [
    "An invitation is already pending. Check invitations before sending another.",
    "आमंत्रण पहले से लंबित है। दोबारा भेजने से पहले आमंत्रण सूची देखें।",
  ],
  DUPLICATE_RECORD: [
    "This number is already registered. Check active and archived records.",
    "यह नंबर पहले से दर्ज है। सक्रिय और संग्रहित रिकॉर्ड देखें।",
  ],
  INSUFFICIENT_STOCK: [
    "There is not enough eligible stock for this action. Check the quantity, batch and expiry.",
    "इस कार्य के लिए पर्याप्त योग्य स्टॉक नहीं है। मात्रा, बैच और समाप्ति तिथि देखें।",
  ],
  STOCK_RANGE: [
    "Check the quantity against the available, damaged or quarantined balance for this action.",
    "मात्रा को उपलब्ध, क्षतिग्रस्त या अलग रखे स्टॉक से मिलाएँ।",
  ],
  PUBLISHING_BLOCKED: [
    "Complete the remaining website requirements before publishing.",
    "प्रकाशित करने से पहले वेबसाइट की बाकी आवश्यकताएँ पूरी करें।",
  ],
  STALE_RECORD: [
    "This record has changed since you opened it. Refresh and review the latest information before saving.",
    "रिकॉर्ड बदल गया है। सहेजने से पहले ताज़ा जानकारी देखें।",
  ],
  SESSION: [
    "Your session has expired. Please sign in again.",
    "आपका सत्र समाप्त हो गया है। फिर साइन इन करें।",
  ],
  DENIED: [
    "You do not have permission to perform this action. Contact the pharmacy owner if you need access.",
    "इस कार्य की अनुमति नहीं है। पहुँच के लिए फ़ार्मेसी मालिक से संपर्क करें।",
  ],
  MISSING: [
    "This record is no longer available. Refresh the list to see the latest records.",
    "यह रिकॉर्ड अब उपलब्ध नहीं है। नई सूची देखने के लिए रिफ़्रेश करें।",
  ],
  LOGIN: ["Check your email and password.", "अपना ईमेल और पासवर्ड जाँचें।"],
  LINK: [
    "This link is no longer valid. Request a new one.",
    "यह लिंक अब मान्य नहीं है। नया लिंक माँगें।",
  ],
  RATE: [
    "Too many requests. Please wait a minute before trying again.",
    "बहुत अधिक अनुरोध हुए हैं। एक मिनट बाद फिर कोशिश करें।",
  ],
  NETWORK: [
    "Unable to connect. Check your connection and try again.",
    "कनेक्शन नहीं हो पाया। इंटरनेट जाँचकर फिर कोशिश करें।",
  ],
  UNCERTAIN: [
    "We couldn't confirm the change. Check the latest record before trying again.",
    "बदलाव की पुष्टि नहीं हो सकी। फिर कोशिश करने से पहले रिकॉर्ड जाँचें।",
  ],
  FILE_SIZE: [
    "Your file exceeds the upload size limit. Choose a smaller file.",
    "फ़ाइल बहुत बड़ी है। छोटी फ़ाइल चुनें।",
  ],
  SCAN_DAMAGED: [
    "This document is damaged or unsupported. Choose an intact image or a PDF of up to five pages.",
    "फ़ाइल खराब या असमर्थित है। सही चित्र या पाँच पृष्ठ तक की PDF चुनें।",
  ],
  SCAN_RETRIEVAL: [
    "Could not retrieve the private file. Retry the scan.",
    "निजी फ़ाइल नहीं मिल सकी। फिर स्कैन करें।",
  ],
  SCAN_INITIALIZATION: [
    "The text reader could not start. Retry shortly or enter details manually.",
    "पाठ रीडर शुरू नहीं हुआ। थोड़ी देर में फिर कोशिश करें या विवरण खुद भरें।",
  ],
  SCAN_PROCESSING: [
    "Background reading was interrupted. Retry the scan or enter details manually.",
    "दस्तावेज़ पढ़ना रुक गया। फिर स्कैन करें या विवरण खुद भरें।",
  ],
  SCAN_UNREADABLE: [
    "No readable text found. Use a well-lit, upright copy or enter details manually.",
    "पाठ पढ़ नहीं पाए। साफ़ और सीधी प्रति चुनें या विवरण खुद भरें।",
  ],
  SCAN_SENSITIVE: [
    "Possible patient information detected. Replace this file with a credential only.",
    "संभावित मरीज़ जानकारी मिली। केवल प्रमाणपत्र की फ़ाइल चुनें।",
  ],
  FILE_TYPE: [
    "This file format is not supported. Choose a supported file.",
    "यह फ़ाइल प्रारूप समर्थित नहीं है। दूसरी फ़ाइल चुनें।",
  ],
  UPLOAD: [
    "Your file could not be uploaded. Check the file and try again.",
    "फ़ाइल अपलोड नहीं हुई। फ़ाइल जाँचकर फिर कोशिश करें।",
  ],
  FILE_EXPIRED: [
    "The upload has expired. Select your file again.",
    "अपलोड का समय समाप्त हो गया। फ़ाइल फिर चुनें।",
  ],
  CANCELLED: [
    "Upload cancelled. Check the file status before retrying.",
    "अपलोड रद्द हुआ। दोबारा कोशिश से पहले फ़ाइल की स्थिति देखें।",
  ],
  EXTRACT: [
    "We couldn't read this file. Check the headings and data, then choose a corrected file.",
    "फ़ाइल पढ़ी नहीं जा सकी। शीर्षक और डेटा जाँचकर सही फ़ाइल चुनें।",
  ],
  REPEATED_ROW: [
    "This file lists the same record more than once. Keep one row and review the file again.",
    "फ़ाइल में एक ही रिकॉर्ड कई बार है। एक पंक्ति रखें और फ़ाइल दोबारा जाँचें।",
  ],
  PRICE: [
    "Enter a valid price in rupees with up to two decimal places.",
    "रुपये में सही कीमत दर्ज करें। दशमलव के बाद अधिकतम दो अंक रखें।",
  ],
  IMPORT_ROW: [
    "Check this row against the import template and correct it before continuing.",
    "इस पंक्ति को आयात टेम्पलेट से मिलाएँ और आगे बढ़ने से पहले सुधारें।",
  ],
  IMPORT_REVIEW: [
    "Review the selected rows and import mode before continuing.",
    "आगे बढ़ने से पहले चुनी गई पंक्तियाँ और आयात मोड जाँचें।",
  ],
  ADDRESS: [
    "This website address is unavailable. Choose a different address.",
    "यह वेबसाइट पता उपलब्ध नहीं है। दूसरा पता चुनें।",
  ],
  SETUP: [
    "Your draft or website address has changed. Refresh and review your setup.",
    "ड्राफ़्ट या वेबसाइट पता बदल गया है। रिफ़्रेश करके जाँचें।",
  ],
  INVALID: [
    "Check the required information and correct any missing or invalid entries.",
    "आवश्यक जानकारी जाँचें और अधूरी या गलत प्रविष्टियाँ सुधारें।",
  ],
  EMAIL: ["Enter a valid email address.", "सही ईमेल पता दर्ज करें।"],
  PHONE: [
    "Enter a valid 10-digit phone number.",
    "10 अंकों का सही फ़ोन नंबर दर्ज करें।",
  ],
  QUANTITY: [
    "Enter a valid quantity and check the selected unit.",
    "सही मात्रा दर्ज करें और चुनी हुई इकाई जाँचें।",
  ],
  DATE: [
    "Check the dates and enter them in the correct order.",
    "तिथियाँ जाँचें और सही क्रम में दर्ज करें।",
  ],
  LOCKED: [
    "The identity and packaging of a linked medicine cannot be changed. Add a separate medicine for a different pack.",
    "जुड़ी हुई दवा का नाम या पैक नहीं बदल सकते। अलग पैक के लिए नई दवा जोड़ें।",
  ],
  STAFF: [
    "Check the account status and assigned permissions before restoring access.",
    "पहुँच बहाल करने से पहले खाता और अनुमतियाँ जाँचें।",
  ],
  INVITE: [
    "The invitation could not be sent. Check pending invitations before trying again.",
    "आमंत्रण नहीं भेजा गया। दोबारा भेजने से पहले लंबित आमंत्रण देखें।",
  ],
  SERVICE: [
    "Something went wrong. Please try again shortly.",
    "कुछ गलत हुआ। थोड़ी देर बाद फिर कोशिश करें।",
  ],
} as const;
type Code = keyof typeof copy;
export function explanation(code: Code) {
  return copy[code][
    typeof document !== "undefined" && document.documentElement.lang === "hi"
      ? 1
      : 0
  ];
}
export class UserError extends Error {
  constructor(
    readonly code: Code,
    readonly targetId?: string,
  ) {
    super(explanation(code));
  }
}
export class AccessDenied extends UserError {
  constructor() {
    super("DENIED");
  }
}
export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
    readonly code?: Code,
    readonly targetId?: string,
  ) {
    super(message);
  }
}
const shown = new WeakSet<object>();
export function presented(e: unknown) {
  return typeof e === "object" && e !== null && shown.has(e);
}
export function problemCode(e: unknown) {
  return e instanceof FieldError || e instanceof UserError ? e.code : undefined;
}
export function message(e: unknown): string {
  if (e instanceof Error) shown.add(e);
  if (e instanceof FieldError || e instanceof UserError)
    return e.code ? explanation(e.code) : e.message;
  if (
    e instanceof TypeError ||
    (e instanceof Error && e.name === "TimeoutError")
  )
    return explanation("NETWORK");
  if (e instanceof Error) {
    switch (e.message) {
      case "Upload cancelled.":
        return explanation("CANCELLED");
      case "File exceeds the allowed size.":
        return explanation("FILE_SIZE");
      case "Unsupported file type. Choose a supported file.":
        return explanation("FILE_TYPE");
      case "Choose an image up to 5 MB.":
      case "Choose a nonempty file up to 5 MB.":
      case "Choose a nonempty file up to 10 MB.":
      case "Wait for the current save to finish.":
      case "Draft changed. Review the latest version.":
      case "Enter a positive INR amount with up to two decimal places.":
      case "Enter a whole positive quantity and a reason of up to 300 characters.":
      case "Enter a WhatsApp number or choose the business phone.":
      case "WhatsApp नंबर दर्ज करें या व्यावसायिक नंबर चुनें।":
      case "Reconnect to save server changes.":
      case "Reload to confirm setup.":
        return e.message;
    }
  }
  return explanation("SERVICE");
}
export function responseProblem(
  path: string,
  status: number,
  payload: unknown,
) {
  const data =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const field =
    typeof data.field === "string" && /^[a-zA-Z0-9_.]{1,80}$/.test(data.field)
      ? data.field
      : "";
  const target =
    typeof data.targetId === "string" && /^[a-f0-9]{24}$/.test(data.targetId)
      ? data.targetId
      : undefined;
  const upload =
    /\/(intent|complete)$/.test(path) && path.startsWith("pharmacies/");
  function classify(): Code {
    if (status === 429) return "RATE";
    if (status === 413) return "FILE_SIZE";
    if (status === 415) return "FILE_TYPE";
    if (status === 401) return path === "login" ? "LOGIN" : "SESSION";
    if (status === 403) return upload && field === "file" ? "UPLOAD" : "DENIED";
    if (status === 404) return "MISSING";
    if (status >= 500)
      return upload
        ? "UPLOAD"
        : path.endsWith("/staff/invitations") || path.endsWith("/resend")
          ? "INVITE"
          : "SERVICE";
    if (typeof data.code === "string" && Object.hasOwn(copy, data.code))
      return data.code as Code;
    if (field === "version" || field === "revision") return "STALE_RECORD";
    if (field === "onHand" && path.endsWith("/archive"))
      return "PHYSICAL_STOCK";
    if (field === "readiness") return "PUBLISHING_BLOCKED";
    if (field === "slug" && status === 409) return "ADDRESS";
    if (path.startsWith("onboarding/") && status === 409) return "SETUP";
    if (
      field === "number" &&
      status === 409 &&
      /\/(licences|pharmacists)(\/|$)/.test(path)
    )
      return "DUPLICATE_RECORD";
    if (field === "name" && status === 409 && path.includes("/medicines/"))
      return "LOCKED";
    if (field === "approval") return "IMPORT_REVIEW";
    if (field === "file" || upload)
      return status === 409
        ? "FILE_EXPIRED"
        : data.detail === "Unsupported file type or import operation."
          ? "FILE_TYPE"
          : "UPLOAD";
    if (field === "staff" || field === "permissions") return "STAFF";
    if (status === 409) return "STALE_RECORD";
    if (
      path === "verify-email" ||
      (path === "reset-password" && (!field || field === "token"))
    )
      return "LINK";
    if (field === "email") return "EMAIL";
    if (/phone/i.test(field)) return "PHONE";
    if (/^(quantity|unit|baseUnit)$/.test(field)) return "QUANTITY";
    if (/^(due|end|expiry|issued|received|start)$/.test(field)) return "DATE";
    return "INVALID";
  }
  const code = classify();
  if (code === "DENIED") return new AccessDenied();
  return field
    ? new FieldError(field, explanation(code), code, target)
    : new UserError(code, target);
}
export function importIssue(field?: string, reason?: string) {
  if (field === "duplicate") return explanation("REPEATED_ROW");
  if (["mrp", "ptr", "ptc", "purchase"].includes(field ?? ""))
    return explanation("PRICE");
  if (/duplicate medicine|SKU already registered/i.test(reason ?? ""))
    return explanation("DUPLICATE_MEDICINE");
  if (field === "quantity" || field === "onHand")
    return explanation("QUANTITY");
  if (field === "expiry" || field === "received") return explanation("DATE");
  if (field === "file") return explanation("EXTRACT");
  if (field === "number" && reason === "Batch already exists.")
    return explanation("DUPLICATE_BATCH");
  if (field === "owner") return explanation("DENIED");
  return explanation("IMPORT_ROW");
}
