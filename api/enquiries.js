const API_URL =
  "https://backend.kipps.ai/api/v1/contacts/contacts/";

async function kippsRequest(url, method, body, signal) {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Api-Key ${process.env.KIPPS_API_KEY}`,
      "Content-Type": "application/json"
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "error",
    signal
  });

  if (!response.ok) {
    throw new Error(`Kipps API error: ${response.status}`);
  }

  return response.json();
}

// Normalize Indian phone numbers
function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");

  return digits.length === 10
    ? `91${digits}`
    : digits;
}

// Find existing contact across all pages
async function findContact(phone, signal) {
  let url = API_URL;

  for (let page = 0; url && page < 20; page++) {
    const data = await kippsRequest(url, "GET", null, signal);

    if (!Array.isArray(data.results)) {
      throw new Error("Invalid contacts response");
    }

    const contact = data.results.find(
      item =>
        normalizePhone(item.phone_number) ===
        normalizePhone(phone)
    );

    if (contact) return contact;

    if (!data.next) return null;

    const next = new URL(data.next, API_URL);

    if (
      next.origin !== new URL(API_URL).origin ||
      next.pathname !== new URL(API_URL).pathname
    ) {
      throw new Error("Invalid pagination URL");
    }

    url = next.toString();
  }

  throw new Error("Contact search exceeded page limit");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      message: "Method not allowed"
    });
  }

  if (!process.env.KIPPS_API_KEY) {
    return res.status(503).json({
      message: "Admissions integration is not configured."
    });
  }

  try {
    const data =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body || {};

    const {
      parent_name,
      student_name,
      phone,
      email,
      student_class,
      exam,
      city,
      language,
      consent
    } = data;

    // Validate required fields
    const required = [
      parent_name,
      student_name,
      student_class,
      exam,
      city,
      language
    ];

    if (
      !required.every(
        value =>
          typeof value === "string" &&
          value.trim().length > 0 &&
          value.length < 150
      ) ||
      consent !== true
    ) {
      return res.status(400).json({
        message: "Please fill all required fields and provide consent."
      });
    }

    const phoneNumber = normalizePhone(phone);

    if (!/^[1-9]\d{9,14}$/.test(phoneNumber)) {
      return res.status(400).json({
        message: "Invalid phone number."
      });
    }

    const examMap = {
      jee: "JEE",
      neet: "NEET",
      foundation: "Foundation"
    };

    const targetExam = examMap[exam];

    if (!targetExam) {
      return res.status(400).json({
        message: "Invalid examination."
      });
    }

    // Initial lead scoring
    let score = 0;

    if (student_class) score += 10;
    if (targetExam) score += 15;
    if (city) score += 5;

    // Course enquiry indicates interest
    score += 10;

    const category =
      score >= 70 ? "Hot" :
      score >= 40 ? "Warm" : "Cold";

    const customFields = {
      student_name: student_name.trim(),
      student_class,
      target_exam: targetExam,
      city: city.trim(),
      preferred_language: language,
      whatsapp_opt_in: true
    };

    const leadFields = {
      lead_score: score,
      lead_category: category,
      admission_stage: "New Enquiry",
      lead_summary:
        `${student_name} is interested in ${targetExam} ` +
        `coaching for Class ${student_class}. ` +
        `Enquiry received through the EduBridge website.`
    };

    const signal = AbortSignal.timeout(12000);

    // Check whether contact already exists
    const existing = await findContact(phoneNumber, signal);

    if (existing) {

      // Preserve existing admission progress
      await kippsRequest(
        `${API_URL}${existing.id}/`,
        "PATCH",
        {
          custom_fields: {
            ...leadFields,
            ...existing.custom_fields,
            ...customFields,
            // Refresh an initial enquiry summary without erasing later counsellor notes.
            ...(!existing.custom_fields?.admission_stage || existing.custom_fields?.admission_stage === 'New Enquiry'
              ? { lead_summary: leadFields.lead_summary } : {})
          }
        },
        signal
      );

    } else {

      // Register new contact
      await kippsRequest(
        API_URL,
        "POST",
        {
          first_name: parent_name.trim(),
          phone_number: `+${phoneNumber}`,
          ...(email && typeof email === "string"
            ? { email: email.trim() }
            : {}),
          custom_fields: {
            ...customFields,
            ...leadFields
          }
        },
        signal
      );
    }

    return res.status(200).json({
      success: true,
      live: true,
      action: existing ? "update" : "create",
      message:
        "Enquiry received! Thank you for requesting admissions guidance."
    });

  } catch (error) {
    console.error("Enquiry integration failed:", error.message);

    return res.status(502).json({
      success: false,
      message: "Unable to save enquiry. Please try again."
    });
  }
}
